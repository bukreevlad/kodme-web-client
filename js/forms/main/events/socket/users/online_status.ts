// Импортируем config
import { FormsRegistry } from "../../../../../core/managers/forms_registry.js";
import { Socket } from "../../../../../config/socket.js";

// Импортируем utils
import { Logger } from "../../../../../utils/logs/logger.js";
import { IndexedDB } from "../../../../../utils/indexed_db.js";

// Импортируем forms
import { Main } from "../../../index.js";

// Импортируем типы
import { isRecord } from "../../../types.js";
import type { ChannelRecord } from "../../../types.js";

/**
 * Нагрузка ws-события обновления онлайн-статуса пользователя.
 */
interface OnlineStatusPayload {

    /** Id пользователя. */
    user_id: string;

    /** Статус присутствия ("online" — в сети, иначе — не в сети). */
    status: string;

}

/**
 * Значение — нагрузка статуса пользователя.
 * @param value - Проверяемое значение.
 * @returns true, если значение похоже на нагрузку.
 */
function isOnlineStatusPayload(value: unknown): value is OnlineStatusPayload {
    return isRecord(value) && typeof value.user_id === "string" && typeof value.status === "string";
}

/**
 * ***************************************************************************
 * Подписка на онлайн-статус собеседника: у диалогов перерисовывается
 * точка статуса на аватаре.
 * ***************************************************************************
 */
export function subscribeOnlineStatus(): void {

    // ***************************************************************************
    // Обновление онлайн статуса пользователя
    // ***************************************************************************
    Socket.client.on("[user]: online status", async (data) => {
        Logger.debug("[app][ws]::[user]: online status", data);

        try {

            // Нагрузка сокета типизирована как unknown: работаем только с известной структурой
            if (!isOnlineStatusPayload(data)) return;

            // Статус присутствия собеседника
            const isOnline = data.status === "online";

            // Получаем каналы из Main.Store
            const channels = FormsRegistry.getOwner<Main>("main")?.store.getAll();

            // Проходим по каналам
            for (const channel of channels ?? []) {

                // Если это диалог с этим пользователем
                if (channel.kind === "dialog" && channel.display_user_id === data.user_id) {

                    // Обновляем статус в сторе: строка списка и открытая форма
                    // сообщений перерисовываются событием item::updated
                    channel.display_user_is_online = isOnline;
                    FormsRegistry.getOwner<Main>("main")?.store.update(channel.id, channel);

                    // Продублировать статус в локальной БД: при открытии форма
                    // сообщений читает канал из кэша (база может быть ещё не
                    // открыта — тогда статус остаётся только в сторе)
                    await IndexedDB.db?.table<ChannelRecord, string>("channels")
                        .update(channel.id, { display_user_is_online: isOnline });

                }

            }

        } catch (error) {
            Logger.error(error);
        }

    });

}
