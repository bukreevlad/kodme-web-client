// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";
import type { StoreId } from "../../../utils/store.js";
import type { MusicDirection, MusicPlaylist } from "../types.js";

/**
 * ***************************************************************************
 * Данные запроса страницы списка музыкальных плейлистов.
 ***************************************************************************
 */
export interface GetMusicPlaylistsData {

    /** Id записи старта (крайний id стора). */
    cursor_id?: StoreId | null;

    /** Направление загрузки ["prev" | "next"]. Без направления — первая страница. */
    direction?: MusicDirection | null | undefined;

    /** Количество записей. */
    offset?: number;

    /** Фильтр по автору (страница автора): видно только его доступные плейлисты. */
    owner_id?: string | null;

}

/**
 * ***************************************************************************
 * Ответ сервера: страница плейлистов + признак продолжения.
 ***************************************************************************
 */
export interface MusicPlaylistPage extends Answer<MusicPlaylist[]> {

    /** Есть ли продолжение в сторону `direction`. */
    has_more?: boolean;

}

/**
 * ***************************************************************************
 * Запрос страницы списка музыкальных плейлистов.
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код (см. functions/get_playlists.ts).
 * @param data - Данные запроса.
 * @returns Ответ сервера страницей плейлистов.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 * ***************************************************************************
 */
export async function getMusicPlaylistsRequest(data: GetMusicPlaylistsData): Promise<MusicPlaylistPage> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<MusicPlaylist[]>("[music-playlist]: get playlists", data);

}
