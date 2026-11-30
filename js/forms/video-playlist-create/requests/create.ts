// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";
import type { VideoPlaylist } from "../../video/types.js";

/**
 * Данные запроса создания плейлиста.
 */
export interface CreateVideoPlaylistData {

    /** Название плейлиста. */
    name: string;

    /** Описание плейлиста. */
    about: string;

    /** Публичен ли плейлист. */
    is_public: boolean;

}

/**
 * ***************************************************************************
 * Запрос создания плейлиста.
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код (handlers/create.ts).
 * @param data - Данные запроса.
 * @returns Ответ сервера meta плейлиста.
 * @throws Error сервера — разбирает вызывающий код.
 * ***************************************************************************
 */
export async function createVideoPlaylistRequest(data: CreateVideoPlaylistData): Promise<Answer<VideoPlaylist | null>> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<VideoPlaylist | null>("[video-playlist]: create", data);

}
