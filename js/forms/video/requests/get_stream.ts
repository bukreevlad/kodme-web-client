// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT_HEAVY } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";
import type { TorrentAudioTrackOption, TorrentFileMedia, TorrentSubtitleTrack } from "../types.js";

/**
 * **************************************************************************
 * Данные запроса URL стрима файла торрента.
 **************************************************************************
 */
export interface GetStreamData {

    /** Id файла торрента. */
    file_id: string;

}

/**
 * **************************************************************************
 * Ответ сервера: URL потокового чтения файла (HTTP Range) и прогресс
 * просмотра.
 **************************************************************************
 */
export interface GetStreamResult extends Answer<{
    /** URL стрима (с токеном короткого срока). */
    url: string;

    /** Формат выдачи: progressive — файл по HTTP Range, hls — MPEG-TS-сегменты. */
    format: "progressive" | "hls";

    /** Есть ли субтитры (внешние файлы торрента). */
    subtitles: boolean;

    /** URL субтитров WebVTT первой дорожки (null — дорожек нет). */
    subtitles_url: string | null;

    /** Дорожки субтитров с готовыми ссылками WebVTT. */
    subtitle_tracks: TorrentSubtitleTrack[];

    /** Звуковые дорожки файла (в порядке контейнера). */
    audio_tracks: TorrentAudioTrackOption[];

    /** Медиаданные файла (длительность, разрешение, кодеки). */
    media: TorrentFileMedia | null;

    /** Прогресс просмотра (null — файл ещё не смотрели). */
    progress: {
        /** Позиция остановки, мс. */
        position_ms: number;

        /** Файл просмотрен до конца. */
        finished: boolean;
    } | null;
}> { }

/**
 * **************************************************************************
 * Запрос URL стрима файла торрента.
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код.
 * @param data - Данные запроса.
 * @returns Ответ сервера URL стрима.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 **************************************************************************
 */
export async function getStreamRequest(data: GetStreamData): Promise<GetStreamResult> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT_HEAVY)
        .emitWithAck<GetStreamResult["data"]>("[torrents-media]: get stream", data);

}
