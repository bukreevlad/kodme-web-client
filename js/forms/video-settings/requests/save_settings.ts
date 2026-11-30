// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";

/**
 * Данные запроса сохранения настроек видео.
 */
export interface SaveVideoSettingsData {

    /** Id видео. */
    video_id: string;

    /** Название видео. */
    title: string;

    /** Описание видео. */
    about: string;

    /** Публично ли видео. */
    is_public: boolean;

}

/**
 * ***************************************************************************
 * Запрос сохранения настроек видео.
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код (handlers/save.ts).
 * @param data - Данные запроса.
 * @returns Ответ сервера.
 * @throws Error сервера — разбирает вызывающий код.
 * ***************************************************************************
 */
export async function saveVideoSettingsRequest(data: SaveVideoSettingsData): Promise<Answer> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck("[video]: save settings", data);

}
