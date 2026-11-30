// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";

/**
 * Элемент нового порядка в запросе.
 */
export interface ReorderMusicItemData {

    /** Id трека. */
    track_id: string;

    /** Новая позиция. */
    position: number;

}

/**
 * Данные запроса пересортировки музыкального плейлиста.
 */
export interface ReorderMusicItemsData {

    /** Id плейлиста. */
    playlist_id: string;

    /** Пара (или часть) элементов с новыми позициями. */
    items: ReorderMusicItemData[];

}

/**
 * ***************************************************************************
 * Запрос пересортировки элементов музыкального плейлиста.
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код (handlers/move_item.ts).
 * @param data - Данные запроса.
 * @returns Ответ сервера.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 * ***************************************************************************
 */
export async function reorderMusicItemsRequest(data: ReorderMusicItemsData): Promise<Answer> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck("[music-playlist]: reorder items", data);

}
