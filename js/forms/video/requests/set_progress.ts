// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";

/**
 * ***************************************************************************
 * Данные запроса сохранения прогресса просмотра файла торрента.
 ***************************************************************************
 */
export interface SetProgressData {

    /** Id файла торрента. */
    file_id: string;

    /** Позиция воспроизведения, мс. */
    position_ms: number;

    /** Просмотрен до конца. */
    finished?: boolean | null | undefined;

}

/**
 * ***************************************************************************
 * Запрос сохранения прогресса просмотра (`[torrents-media]: set progress`).
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код.
 * @param data - Данные запроса.
 * @returns Ответ сервера.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 ***************************************************************************
 */
export async function setProgressRequest(data: SetProgressData): Promise<Answer<unknown>> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<unknown>("[torrents-media]: set progress", data);

}
