// Импортируем config
import { Socket } from "../../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../../types/domain.js";
import type { MessageRecord } from "../../types.js";

/**
 * Данные запроса закреплённых сообщений чата.
 */
export interface GetPinnedData {

    /** Id канала. */
    channel_id: string;

}

/**
 * Результат запроса закреплённых сообщений.
 */
export interface GetPinnedResult {

    /** Закреплённые сообщения (свежие закрепы первыми). */
    messages: MessageRecord[];

}

/**
 * ***************************************************************************
 * Получить закреплённые сообщения чата.
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу.
 * @param data - Данные запроса.
 * @returns Закреплённые сообщения канала.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 * ***************************************************************************
 */
export async function getPinnedRequest(data: GetPinnedData): Promise<Answer<GetPinnedResult>> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<GetPinnedResult>("[message]: get pinned", data);

}
