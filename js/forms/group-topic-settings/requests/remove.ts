// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";

/**
 * Данные запроса удаления темы.
 */
export interface GroupTopicRemoveData {

    /** Id темы. */
    channel_id: string;

}

/**
 * Результат удаления темы: сервер сообщает, сколько сообщений удалено.
 */
export interface GroupTopicRemoveResult {

    /** Число удалённых сообщений темы. */
    removed_messages?: number;

}

/**
 * ***************************************************************************
 * Запрос полного удаления темы.
 * @param data - Данные запроса.
 * @returns Успешный ответ сервера с числом удалённых сообщений.
 * @throws Error сервера — разбирает вызывающий код (обработчик подтверждения
 *   диалога удаления).
 * ***************************************************************************
 */
export async function removeRequest(data: GroupTopicRemoveData): Promise<Answer<GroupTopicRemoveResult>> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<GroupTopicRemoveResult>("[group-topic]: remove", data);

}
