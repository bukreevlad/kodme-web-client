// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";

/**
 * Данные запроса удаления элемента музыкального плейлиста.
 */
export interface RemoveMusicItemData {

    /** Id плейлиста. */
    playlist_id: string;

    /** Id трека. */
    track_id: string;

}

/**
 * ***************************************************************************
 * Запрос удаления трека из плейлиста (строка связки; сам трек не трогается).
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код (handlers/remove_item.ts).
 * @param data - Данные запроса.
 * @returns Ответ сервера.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 * ***************************************************************************
 */
export async function removeMusicItemRequest(data: RemoveMusicItemData): Promise<Answer> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck("[music-playlist]: remove item", data);

}
