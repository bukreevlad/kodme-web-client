// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";

/**
 * Элемент нового порядка в запросе.
 */
export interface ReorderVideoItemData {

    /** Id видео. */
    video_id: string;

    /** Новая позиция. */
    position: number;

}

/**
 * Данные запроса пересортировки плейлиста.
 */
export interface ReorderVideoItemsData {

    /** Id плейлиста. */
    playlist_id: string;

    /** Пара (или часть) элементов с новыми позициями. */
    items: ReorderVideoItemData[];

}

/**
 * ***************************************************************************
 * Запрос пересортировки элементов плейлиста.
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код (handlers/move_item.ts).
 * @param data - Данные запроса.
 * @returns Ответ сервера.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 * ***************************************************************************
 */
export async function reorderVideoItemsRequest(data: ReorderVideoItemsData): Promise<Answer> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck("[video-playlist]: reorder items", data);

}
