// Импортируем config
import { Socket } from "../../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../../types/domain.js";

/**
 * Данные запроса закрепления сообщения.
 */
export interface PinMessageData {

    /** Id сообщения. */
    message_id: string;

}

/**
 * Результат закрепления сообщения.
 */
export interface PinMessageResult {

    /** Закреплено ли сообщение (повторный закреп идемпотентен). */
    pinned: boolean;

    /** Момент закрепления (ISO). */
    pinned_at?: string | null;

}

/**
 * ***************************************************************************
 * Закрепить сообщение.
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу.
 * @param data - Данные запроса.
 * @returns Результат закрепления.
 * @throws Ошибка сокета/таймаута (PIN_LIMIT_EXCEEDED, ACCESS_DENIED)
 *         пробрасывается без изменений.
 * ***************************************************************************
 */
export async function pinMessageRequest(data: PinMessageData): Promise<Answer<PinMessageResult>> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<PinMessageResult>("[message]: pin", data);

}
