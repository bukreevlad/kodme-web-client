// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";

/**
 * Данные запроса добавления трека в плейлист.
 */
export interface AddTrackItemData {

    /** Id плейлиста. */
    playlist_id: string;

    /** Id трека. */
    track_id: string;

}

/**
 * ***************************************************************************
 * Запрос добавления трека в музыкальный плейлист (повторное добавление
 * идемпотентно).
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код (handlers/pick.ts).
 * @param data - Данные запроса.
 * @returns Ответ сервера.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 * ***************************************************************************
 */
export async function addTrackItemAtRequest(data: AddTrackItemData): Promise<Answer> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck("[music-playlist]: add item", data);

}
