// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";

/**
 * Данные запроса сохранения настроек трека.
 */
export interface SaveMusicTrackSettingsData {

    /** Id трека. */
    track_id: string;

    /** Название трека. */
    title: string;

    /** Исполнитель трека. */
    artist: string;

    /** Публичен ли трек. */
    is_public: boolean;

}

/**
 * ***************************************************************************
 * Запрос сохранения настроек трека.
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код (handlers/save.ts).
 * @param data - Данные запроса.
 * @returns Ответ сервера.
 * @throws Error сервера — разбирает вызывающий код.
 * ***************************************************************************
 */
export async function saveMusicTrackSettingsRequest(data: SaveMusicTrackSettingsData): Promise<Answer> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck("[music]: save settings", data);

}
