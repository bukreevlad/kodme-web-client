// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";
import type { MusicTrack } from "../../music/types.js";

/**
 * Данные запроса настроек трека.
 */
export interface GetMusicTrackSettingsData {

    /** Id трека. */
    track_id: string;

}

/**
 * ***************************************************************************
 * Запрос настроек трека (meta для формы редактирования).
 * @param data - Данные запроса.
 * @returns Ответ сервера meta трека.
 * @throws Error сервера — разбирает вызывающий код (index.ts).
 * ***************************************************************************
 */
export async function getMusicTrackSettingsRequest(data: GetMusicTrackSettingsData): Promise<Answer<MusicTrack | null>> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<MusicTrack | null>("[music]: get settings", data);

}
