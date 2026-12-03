// Импортируем config
import { Socket } from "../../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../../types/domain.js";

/**
 * Данные запроса открепления сообщения.
 */
export interface UnpinMessageData {

    /** Id сообщения. */
    message_id: string;

}

/**
 * Результат открепления сообщения.
 */
export interface UnpinMessageResult {

    /** Закреплено ли сообщение (после открепления — всегда false). */
    pinned: boolean;

}

/**
 * ***************************************************************************
 * Открепить сообщение.
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу.
 * @param data - Данные запроса.
 * @returns Результат открепления.
 * @throws Ошибка сокета/таймаута (ACCESS_DENIED) пробрасывается без изменений.
 * ***************************************************************************
 */
export async function unpinMessageRequest(data: UnpinMessageData): Promise<Answer<UnpinMessageResult>> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<UnpinMessageResult>("[message]: unpin", data);

}
