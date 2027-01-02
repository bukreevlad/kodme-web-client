// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";

/**
 * ***************************************************************************
 * Данные запроса удаления торрента.
 ***************************************************************************
 */
export interface RemoveTorrentData {

    /** Id торрента. */
    torrent_id: string;

}

/**
 * ***************************************************************************
 * Запрос удаления торрента из коллекции (`[torrents-media]: remove`).
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код.
 * @param data - Данные запроса.
 * @returns Ответ сервера.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 ***************************************************************************
 */
export async function removeTorrentRequest(data: RemoveTorrentData): Promise<Answer<unknown>> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<unknown>("[torrents-media]: remove", data);

}
