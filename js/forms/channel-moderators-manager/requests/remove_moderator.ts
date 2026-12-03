// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";

/**
 * Данные запроса удаления модератора канала.
 */
export interface ChannelRemoveModeratorData {

    /** Id канала. */
    channel_id: string;

    /** Id пользователя-модератора. */
    user_id: string;

}

/**
 * ************************************************************************
 * Запрос удаления модератора канала.
 * @param data - Данные запроса.
 * @returns Ответ сервера без данных.
 * @throws Error сервера — разбирает вызывающий код (removeModeratorHandler).
 * ************************************************************************
 */
export async function removeModeratorRequest(data: ChannelRemoveModeratorData): Promise<Answer<undefined>> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<undefined>("[channel]: remove moderator", data);

}
