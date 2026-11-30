// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";
import type { StoreId } from "../../../utils/store.js";
import type { MusicDirection, MusicTrack } from "../types.js";

/**
 * ***************************************************************************
 * Данные запроса страницы списка треков.
 ***************************************************************************
 */
export interface GetTracksData {

    /** Id записи старта (крайний id стора). */
    cursor_id?: StoreId | null;

    /** Направление загрузки ["prev" | "next"]. Без направления — первая страница. */
    direction?: MusicDirection | null | undefined;

    /** Количество записей. */
    offset?: number;

    /** Фильтр по автору (страница автора): видно только его доступные треки. */
    owner_id?: string | null;

}

/**
 * ***************************************************************************
 * Ответ сервера: страница треков + признак продолжения.
 ***************************************************************************
 */
export interface TrackPage extends Answer<MusicTrack[]> {

    /** Есть ли продолжение в сторону `direction`. */
    has_more?: boolean;

}

/**
 * ***************************************************************************
 * Запрос страницы списка треков.
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код (см. functions/get_tracks.ts).
 * @param data - Данные запроса.
 * @returns Ответ сервера страницей треков.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 * ***************************************************************************
 */
export async function getTracksRequest(data: GetTracksData): Promise<TrackPage> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<MusicTrack[]>("[music]: get tracks", data);

}
