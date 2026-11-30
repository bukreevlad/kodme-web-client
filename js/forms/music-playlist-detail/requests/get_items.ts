// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";
import type { StoreId } from "../../../utils/store.js";
import type { MusicDirection } from "../../music/types.js";
import type { MusicPlaylistItemPayload } from "../types.js";

/**
 * Данные запроса страницы содержимого музыкального плейлиста.
 */
export interface GetMusicPlaylistItemsData {

    /** Id плейлиста. */
    playlist_id: string;

    /** Id строки старта (крайний id стора). */
    cursor_id?: StoreId | null;

    /** Направление загрузки ["prev" | "next"]. Без направления — первая страница. */
    direction?: MusicDirection | null | undefined;

    /** Количество записей. */
    offset?: number;

}

/**
 * Ответ сервера: страница элементов плейлиста + признак продолжения.
 */
export interface MusicPlaylistItemsPage extends Answer<MusicPlaylistItemPayload[]> {

    /** Есть ли продолжение в сторону `direction`. */
    has_more?: boolean;

}

/**
 * ***************************************************************************
 * Запрос страницы содержимого музыкального плейлиста.
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код (functions/get_playlist_items.ts).
 * @param data - Данные запроса.
 * @returns Ответ сервера страницей элементов.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 * ***************************************************************************
 */
export async function getMusicPlaylistItemsRequest(data: GetMusicPlaylistItemsData): Promise<MusicPlaylistItemsPage> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<MusicPlaylistItemPayload[]>("[music-playlist]: get items", data);

}
