// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";
import type { MusicPlaylist } from "../../music/types.js";

/**
 * Данные запроса создания музыкального плейлиста.
 */
export interface CreateMusicPlaylistData {

    /** Название плейлиста. */
    name: string;

    /** Описание плейлиста. */
    about: string;

    /** Публичен ли плейлист. */
    is_public: boolean;

}

/**
 * ***************************************************************************
 * Запрос создания музыкального плейлиста.
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код (handlers/create.ts).
 * @param data - Данные запроса.
 * @returns Ответ сервера meta плейлиста.
 * @throws Error сервера — разбирает вызывающий код.
 * ***************************************************************************
 */
export async function createMusicPlaylistRequest(data: CreateMusicPlaylistData): Promise<Answer<MusicPlaylist | null>> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<MusicPlaylist | null>("[music-playlist]: create", data);

}
