// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";

/**
 * **************************************************************************
 * Данные запроса изменения названия торрента.
 **************************************************************************
 */
export interface SetNameData {

    /** Id торрента. */
    torrent_id: string;

    /** Новое название. */
    name: string;

    /** Id фильма TMDB (null — очистить; undefined — не менять). */
    tmdb_id?: number | null | undefined;

}

/**
 * **************************************************************************
 * Ответ сервера на изменение торрента.
 **************************************************************************
 */
export interface SetNameResultData {

    /** Id торрента. */
    torrent_id: string;

    /** Название после изменения. */
    name: string;

    /** Id фильма TMDB после изменения (null — не задан). */
    tmdb_id: number | null;

}

/**
 * **************************************************************************
 * Запрос изменения названия торрента (`[torrents-media]: set name`).
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код.
 * @param data - Данные запроса.
 * @returns Ответ сервера.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 **************************************************************************
 */
export async function setNameRequest(data: SetNameData): Promise<Answer<SetNameResultData>> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<SetNameResultData>("[torrents-media]: set name", data);

}
