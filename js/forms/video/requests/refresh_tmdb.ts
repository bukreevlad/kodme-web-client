// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";
import type { TorrentImage, TorrentTmdbMeta } from "../types.js";

/**
 * **************************************************************************
 * Данные запроса обновления метаданных фильма из TMDB.
 **************************************************************************
 */
export interface RefreshTmdbData {

    /** Id торрента. */
    torrent_id: string;

    /** Id фильма TMDB (null — искать по названию; undefined — сохранённый). */
    tmdb_id?: number | null | undefined;

    /** Название для поиска (undefined — текущее название карточки). */
    name?: string | null | undefined;

}

/**
 * **************************************************************************
 * Ответ сервера: метаданные фильма (null — ничего не найдено).
 **************************************************************************
 */
export interface RefreshTmdbResult extends Answer<{
    /** Метаданные фильма из TMDB. */
    tmdb_meta: TorrentTmdbMeta | null;
    /** Обложка из хранилища (null — нет). */
    poster?: TorrentImage | null;
    /** Название карточки после обновления (локализованное из TMDB). */
    name?: string | null;
    /** Id фильма TMDB после обновления (null — не задан). */
    tmdb_id?: number | null;
}> { }

/**
 * **************************************************************************
 * Запрос обновления метаданных фильма из TMDB
 * (`[torrents-media]: refresh tmdb`).
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код.
 * @param data - Данные запроса.
 * @returns Ответ сервера с метаданными фильма.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 **************************************************************************
 */
export async function refreshTmdbRequest(data: RefreshTmdbData): Promise<RefreshTmdbResult> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<RefreshTmdbResult["data"]>("[torrents-media]: refresh tmdb", data);

}
