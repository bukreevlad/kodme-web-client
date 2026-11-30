// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";

/**
 * Данные запроса удаления элемента плейлиста.
 */
export interface RemoveVideoItemData {

    /** Id плейлиста. */
    playlist_id: string;

    /** Id видео. */
    video_id: string;

}

/**
 * ***************************************************************************
 * Запрос удаления видео из плейлиста (строка связки; само видео не трогается).
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код (handlers/remove_item.ts).
 * @param data - Данные запроса.
 * @returns Ответ сервера.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 * ***************************************************************************
 */
export async function removeVideoItemRequest(data: RemoveVideoItemData): Promise<Answer> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck("[video-playlist]: remove item", data);

}
