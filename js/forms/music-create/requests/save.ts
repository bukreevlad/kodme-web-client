// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT_SAVE_ATTACH } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";
import type { MusicTrack } from "../../music/types.js";

/**
 * Данные запроса завершения загрузки трека.
 */
export interface SaveTrackData {

    /** Id загруженного документа. */
    document_id: string;

    /** Название трека. */
    title: string;

    /** Исполнитель (пустая строка — сервер возьмёт тег из файла). */
    artist: string;

    /** Публичен ли трек. */
    is_public: boolean;

}

/**
 * ***************************************************************************
 * Завершение загрузки трека: документ и запись библиотеки создаются
 * на сервере одной операцией, ответ — meta новой записи.
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код (handlers/upload.ts).
 * @param data - Данные запроса.
 * @returns Ответ сервера meta трека.
 * @throws Error сервера — разбирает вызывающий код.
 * ***************************************************************************
 */
export async function saveTrackRequest(data: SaveTrackData): Promise<Answer<MusicTrack | null>> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT_SAVE_ATTACH)
        .emitWithAck<MusicTrack | null>("[music]: save", data);

}
