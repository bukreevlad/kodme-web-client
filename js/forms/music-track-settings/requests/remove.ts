// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";

/**
 * Данные запроса удаления трека.
 */
export interface RemoveMusicData {

    /** Id трека. */
    track_id: string;

}

/**
 * ***************************************************************************
 * Запрос удаления трека (soft delete на сервере).
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код (handlers/remove.ts).
 * @param data - Данные запроса.
 * @returns Ответ сервера.
 * @throws Error сервера — разбирает вызывающий код.
 * ***************************************************************************
 */
export async function removeMusicRequest(data: RemoveMusicData): Promise<Answer> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck("[music]: remove", data);

}
