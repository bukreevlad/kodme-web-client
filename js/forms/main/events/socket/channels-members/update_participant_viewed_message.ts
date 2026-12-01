// Импортируем config
import { Socket } from "../../../../../config/socket.js";

// Импортируем utils
import { Logger } from "../../../../../utils/logs/logger.js";
import { AsyncQueue } from "../../../../../utils/helpers/async_queue.js";

// Импортируем functions
import { applyParticipantReadState } from "../../../functions/apply_participant_read_state.js";
import { isParticipantReadStateData } from "../../../functions/apply_participant_read_state.js";

// Очередь выполнения socket событий
const asyncQueue = new AsyncQueue();

/**
 * ***************************************************************************
 * Подписка на отметку «прочитано» собеседником: обновляется крайнее
 * просмотренное сообщение в локальной БД и сайдбаре, а открытый диалог
 * перерисовывает статусы прочтения своих сообщений.
 *
 * Позиция собеседника, пришедшая пока он был офлайн, догоняется событием
 * `participant_viewed` личной ленты — оба пути применяются одинаково.
 * ***************************************************************************
 */
export function subscribeUpdateParticipantViewedMessage(): void {

    // ***************************************************************************
    // Обновление просмотренного сообщения участником
    // ***************************************************************************
    Socket.client.on("[channel-member]: update participant viewed message", (data) => {
        Logger.debug("[app][ws]::[channel-member]: update participant viewed message", data);

        // Сохраняем задачу в очереди и выполняем асинхронно
        asyncQueue.enqueue(async () => {

            try {

                // Нагрузка сокета типизирована как unknown: работаем только с известной структурой
                if (!isParticipantReadStateData(data)) return;

                // Применяем отметку собеседника (патч внутри аплайера не
                // «воскрешает» удалённый канал)
                await applyParticipantReadState(data);

            } catch (error) {
                Logger.error(error);
            }

        });

    });

}
