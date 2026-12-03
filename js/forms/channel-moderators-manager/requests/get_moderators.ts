// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";
import type { ChannelModeratorRecord } from "../types.js";

/**
 * Данные запроса страницы списка модераторов канала.
 */
export interface ChannelModeratorsGetData {

    /** Id канала. */
    channel_id?: string;

    /** Направление загрузки ["prev" | "next"] — отсутствует: первая страница. */
    direction?: "prev" | "next" | undefined;

    /** Id крайней записи, с которой начинать выборку. */
    cursor_id?: string | undefined;

    /** Количество записей. */
    offset?: number;

}

/**
 * Ответ сервера: страница списка модераторов плюс признак продолжения в
 * запрошенном направлении (has_more добавлен поверх Answer).
 */
export interface ChannelModeratorsPage extends Answer<ChannelModeratorRecord[]> {

    /** Есть ли записи в запрошенном направлении. */
    has_more?: boolean;

}

/**
 * ************************************************************************
 * Запрос страницы списка модераторов канала.
 * @param data - Данные запроса.
 * @returns Ответ сервера страницей модераторов.
 * @throws Error сервера — разбирает вызывающий код (getModerators).
 * ************************************************************************
 */
export async function getModeratorsRequest(data: ChannelModeratorsGetData): Promise<ChannelModeratorsPage> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<ChannelModeratorRecord[]>("[channel]: get moderators", data);

}
