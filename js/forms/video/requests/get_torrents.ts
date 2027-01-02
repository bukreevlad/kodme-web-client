// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";
import type { StoreId } from "../../../utils/store.js";
import type { TorrentItem } from "../types.js";

/**
 * **************************************************************************
 * Данные запроса страницы списка торрентов.
 **************************************************************************
 */
export interface GetTorrentsData {

    /** Id записи старта (крайний id стора). */
    cursor_id?: StoreId | null;

    /** Направление загрузки ["prev" | "next"]. Без направления — первая страница. */
    direction?: "prev" | "next" | null | undefined;

    /** Количество записей. */
    offset?: number;

}

/**
 * **************************************************************************
 * Ответ сервера: страница торрентов + признак продолжения в запрошенном
 * направлении (сервер добавляет `has_more` к общему ответу API).
 **************************************************************************
 */
export interface TorrentItemPage extends Answer<TorrentItem[]> {

    /** Есть ли продолжение в сторону `direction`. */
    has_more?: boolean;

}

/**
 * **************************************************************************
 * Запрос страницы списка торрентов (вкладка «Торренты»).
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код.
 * @param data - Данные запроса.
 * @returns Ответ сервера страницей торрентов.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 **************************************************************************
 */
export async function getTorrentsRequest(data: GetTorrentsData): Promise<TorrentItemPage> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<TorrentItem[]>("[torrents-media]: get library", {
            direction: data.direction ?? null,
            cursor_id: data.cursor_id ?? "",
            offset: data.offset ?? 35
        });

}
