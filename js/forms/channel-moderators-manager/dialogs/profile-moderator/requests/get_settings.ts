// Импортируем config
import { Socket } from "../../../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../../../types/domain.js";
import type { ChannelModeratorRecord } from "../../../types.js";

/**
 * Данные запроса настроек модератора.
 */
export interface GetModeratorSettingsData {

    /** Id канала. */
    channel_id: string;

    /** Id пользователя-модератора. */
    user_id: string;

}

/**
 * ************************************************************************
 * Запрос настроек модератора канала.
 * @param data - Данные запроса.
 * @returns Ответ сервера данными модератора.
 * @throws Error сервера — разбирает вызывающий код (_onBeforeOpen формы).
 * ************************************************************************
 */
export async function getModeratorSettingsRequest(data: GetModeratorSettingsData): Promise<Answer<ChannelModeratorRecord>> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<ChannelModeratorRecord>("[channel]: get moderator settings", data);

}
