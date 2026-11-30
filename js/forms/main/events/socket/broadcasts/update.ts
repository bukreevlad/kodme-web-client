// Импортируем config
import { FormsRegistry } from "../../../../../core/managers/forms_registry.js";
import { Socket } from "../../../../../config/socket.js";

// Импортируем utils
import { Logger } from "../../../../../utils/logs/logger.js";
import { AsyncQueue } from "../../../../../utils/helpers/async_queue.js";

// Импортируем forms
import { Video } from "../../../../video/index.js";
import { BroadcastPlay } from "../../../../broadcast-play/index.js";

// Импортируем типы
import { isRecord } from "../../../types.js";
import type { BroadcastCast } from "../../../../broadcast-play/types.js";

// Очередь выполнения socket событий
const asyncQueue = new AsyncQueue();

/**
 * Нагрузка ws-события обновления трансляции: id плюс частичные поля
 * трансляции (сервер присылает изменённые поля, структуру полей
 * задаёт контракт "[broadcast]: update").
 */
interface BroadcastUpdatePayload extends Partial<BroadcastCast> {

    /** Id трансляции. */
    id: string;

}

/**
 * Значение — нагрузка обновления трансляции.
 * @param value - Проверяемое значение.
 * @returns true, если значение похоже на нагрузку.
 */
function isBroadcastUpdatePayload(value: unknown): value is BroadcastUpdatePayload {
    return isRecord(value) && typeof value.id === "string";
}

/**
 * ***************************************************************************
 * Подписка на обновление трансляции: изменённые поля мержатся поверх
 * текущих — в списке трансляций и в открытой форме воспроизведения.
 * ***************************************************************************
 */
export function subscribeBroadcastUpdate(): void {

    // ***************************************************************************
    // SocketEvent
    // ***************************************************************************
    Socket.client.on("[broadcast]: update", (data, timestamp) => {
        Logger.debug("[app][ws]::[broadcast]: update", data, timestamp);

        // Сохраняем задачу в очереди и выполняем асинхронно
        asyncQueue.enqueue(async () => {

            try {

                // Нагрузка сокета типизирована как unknown: мержим только известную структуру
                if (!isBroadcastUpdatePayload(data)) return;

                // Обновляем данные трансляции во всех открытых формах
                // «Видео»: раздел и страницы авторов (префикс "video:" —
                // только они; "video-settings:*" и прочие не затрагиваются)
                const videoForms = [
                    FormsRegistry.getOwner<Video>("video"),
                    ...FormsRegistry.getOwners<Video>("video:")
                ].filter((form): form is Video => Boolean(form));

                for (const videoForm of videoForms) {

                    // Получаем Store и стрим
                    const store = videoForm.store;
                    if (!store) continue;

                    const cast = store.get(data.id);

                    // Обновляем
                    if (cast) {
                        store.update(data.id, { ...cast, ...data });
                    }

                }

                // Обновляем данне трансляции если она открыта
                const broadcastPlayForm = FormsRegistry.getOwner<BroadcastPlay>(`broadcast-play:${data.id}`);
                if (broadcastPlayForm) {

                    // Получаем стрим
                    const cast = broadcastPlayForm.cast;
                    if (cast) {
                        // Обновляем
                        const updateCast = {
                            ...cast,
                            ...data
                        };
                        broadcastPlayForm.update(updateCast);
                    }

                }

            } catch (error) {
                Logger.error(error);
            }

        });

    });

}
