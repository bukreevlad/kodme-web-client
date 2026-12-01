// Импортируем config
import { Socket } from "../../../../../config/socket.js";

// Импортируем utils
import { Logger } from "../../../../../utils/logs/logger.js";
import { AsyncQueue } from "../../../../../utils/helpers/async_queue.js";

// Импортируем functions
import { applyReadState } from "../../../functions/apply_read_state.js";
import { isReadStateData } from "../../../functions/apply_read_state.js";

// Очередь выполнения socket событий
const asyncQueue = new AsyncQueue();

/**
 * ***************************************************************************
 * Подписка на отметку «прочитано» у самого пользователя: запоминается
 * просмотренное сообщение и серверный счётчик непрочитанных — в локальной
 * БД и в сайдбаре (отметки с других устройств пользователя).
 * ***************************************************************************
 */
export function subscribeUpdateLastViewedMessage(): void {

    // ***************************************************************************
    // Обновление просмотренного сообщения
    // ***************************************************************************
    Socket.client.on("[channel-member]: update last viewed message", (data) => {
        Logger.debug("[app][ws]::[channel-member]: update last viewed message", data);

        // Сохраняем задачу в очереди и выполняем асинхронно
        asyncQueue.enqueue(async () => {

            try {

                // Нагрузка сокета типизирована как unknown: работаем только с известной структурой
                if (!isReadStateData(data)) return;

                // Применяем отметку и счётчик (записи канала может не быть —
                // событие могло прийти раньше загрузки канала; удалённый
                // канал не «воскресает» — патч внутри applyReadState)
                await applyReadState(data);

            } catch (error) {
                Logger.error(error);
            }

        });

    });

}
