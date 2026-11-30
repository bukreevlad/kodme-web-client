// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";
import type { VideoItem } from "../../video/types.js";

/**
 * Данные запроса настроек видео.
 */
export interface GetVideoSettingsData {

    /** Id видео. */
    video_id: string;

}

/**
 * ***************************************************************************
 * Запрос настроек видео (meta для формы редактирования).
 * @param data - Данные запроса.
 * @returns Ответ сервера meta видео.
 * @throws Error сервера — разбирает вызывающий код (index.ts).
 * ***************************************************************************
 */
export async function getVideoSettingsRequest(data: GetVideoSettingsData): Promise<Answer<VideoItem | null>> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<VideoItem | null>("[video]: get settings", data);

}
