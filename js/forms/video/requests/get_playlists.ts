// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";
import type { StoreId } from "../../../utils/store.js";
import type { BroadcastDirection, VideoPlaylist } from "../types.js";

/**
 * ***************************************************************************
 * Данные запроса страницы списка плейлистов.
 ***************************************************************************
 */
export interface GetPlaylistsData {

    /** Id записи старта (крайний id стора). */
    cursor_id?: StoreId | null;

    /** Направление загрузки ["prev" | "next"]. Без направления — первая страница. */
    direction?: BroadcastDirection | null | undefined;

    /** Количество записей. */
    offset?: number;

    /** Фильтр по автору (страница автора): видно только его доступные записи. */
    owner_id?: string | null;

}

/**
 * ***************************************************************************
 * Ответ сервера: страница плейлистов + признак продолжения в запрошенном
 * направлении (сервер добавляет `has_more` к общему ответу API).
 ***************************************************************************
 */
export interface PlaylistPage extends Answer<VideoPlaylist[]> {

    /** Есть ли продолжение в сторону `direction`. */
    has_more?: boolean;

}

/**
 * ***************************************************************************
 * Запрос страницы списка плейлистов.
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код (см. functions/get_playlists.ts).
 * @param data - Данные запроса.
 * @returns Ответ сервера страницей плейлистов.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 ***************************************************************************
 */
export async function getPlaylistsRequest(data: GetPlaylistsData): Promise<PlaylistPage> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<VideoPlaylist[]>("[video-playlist]: get playlists", data);

}
