// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT_SAVE_ATTACH } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";
import type { VideoItem } from "../../video/types.js";

/**
 * Данные запроса завершения загрузки видео.
 */
export interface SaveVideoData {

    /** Id загруженного документа. */
    document_id: string;

    /** Название видео. */
    title: string;

    /** Описание видео. */
    about: string;

    /** Публично ли видео. */
    is_public: boolean;

}

/**
 * ***************************************************************************
 * Завершение загрузки видео: документ и запись библиотеки создаются
 * на сервере одной операцией, ответ — meta новой записи.
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код (handlers/upload.ts).
 * @param data - Данные запроса.
 * @returns Ответ сервера meta видео.
 * @throws Error сервера — разбирает вызывающий код.
 * ***************************************************************************
 */
export async function saveVideoRequest(data: SaveVideoData): Promise<Answer<VideoItem | null>> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT_SAVE_ATTACH)
        .emitWithAck<VideoItem | null>("[video]: save", data);

}
