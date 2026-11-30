// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";
import type { StoreId } from "../../../utils/store.js";
import type { BroadcastDirection, VideoItem } from "../types.js";

/**
 * ***************************************************************************
 * Данные запроса страницы списка видео.
 ***************************************************************************
 */
export interface GetVideoItemsData {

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
 * Ответ сервера: страница видео + признак продолжения в запрошенном
 * направлении (сервер добавляет `has_more` к общему ответу API).
 ***************************************************************************
 */
export interface VideoItemPage extends Answer<VideoItem[]> {

    /** Есть ли продолжение в сторону `direction`. */
    has_more?: boolean;

}

/**
 * ***************************************************************************
 * Запрос страницы списка видео.
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код (см. functions/get_video_items.ts).
 * @param data - Данные запроса.
 * @returns Ответ сервера страницей видео.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 ***************************************************************************
 */
export async function getVideoItemsRequest(data: GetVideoItemsData): Promise<VideoItemPage> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<VideoItem[]>("[video]: get items", data);

}
