// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";

/**
 * Данные запроса добавления видео в плейлист.
 */
export interface AddVideoItemData {

    /** Id плейлиста. */
    playlist_id: string;

    /** Id видео. */
    video_id: string;

}

/**
 * ***************************************************************************
 * Запрос добавления видео в плейлист (повторное добавление идемпотентно).
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код (handlers/pick.ts).
 * @param data - Данные запроса.
 * @returns Ответ сервера.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 * ***************************************************************************
 */
export async function addVideoItemAtRequest(data: AddVideoItemData): Promise<Answer> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck("[video-playlist]: add item", data);

}
