// Импортируем config
import { Socket } from "../../../../config/socket.js";

// Импортируем utils
import { Logger } from "../../../../utils/logs/logger.js";

// Импортируем functions
import { applyStreamUpdate } from "../../functions/stream_update.js";

// Импортируем типы
import type { SocketEventHandler } from "../../../../config/socket.js";
import type { TorrentView } from "../../index.js";
import type { StreamUpdatedPayload } from "../../functions/stream_update.js";
import type { TorrentAudioTrackOption, TorrentFileMedia } from "../../../video/types.js";

/**
 * ***************************************************************************
 * Приватное: проверка nullable-строки из сокета.
 * @param value - Проверяемое значение.
 * @returns true, если это строка либо null.
 * ***************************************************************************
 */
function isNullableString(value: unknown): value is string | null {
    return value === null || typeof value === "string";
}

/**
 * ***************************************************************************
 * Приватное: проверка nullable-числа из сокета.
 * @param value - Проверяемое значение.
 * @returns true, если это конечное число либо null.
 * ***************************************************************************
 */
function isNullableNumber(value: unknown): value is number | null {
    return value === null || (typeof value === "number" && Number.isFinite(value));
}

/**
 * ***************************************************************************
 * Приватное: сужение элемента audio_tracks до контракта get stream.
 * @param value - Проверяемое значение.
 * @returns true, если значение похоже на звуковую дорожку.
 * ***************************************************************************
 */
function isAudioTrackOption(value: unknown): value is TorrentAudioTrackOption {
    if (typeof value !== "object" || value === null) return false;
    const track = value as Partial<TorrentAudioTrackOption>;
    return typeof track.index === "number"
        && isNullableString(track.title)
        && isNullableString(track.language)
        && isNullableString(track.path)
        && isNullableNumber(track.file_index);
}

/**
 * ***************************************************************************
 * Приватное: сужение media до контракта get stream.
 * @param value - Проверяемое значение.
 * @returns true, если значение похоже на медиаданные файла.
 * ***************************************************************************
 */
function isFileMedia(value: unknown): value is TorrentFileMedia {
    if (typeof value !== "object" || value === null) return false;
    const media = value as Partial<TorrentFileMedia>;
    return isNullableNumber(media.duration_ms)
        && isNullableNumber(media.width)
        && isNullableNumber(media.height)
        && isNullableString(media.video_codec)
        && isNullableString(media.audio_codec)
        && isNullableNumber(media.audio_channels);
}

/**
 * ***************************************************************************
 * Приватное: сужение payload'а события stream updated.
 * @param value - Значение из сокета.
 * @returns true, если payload соответствует контракту события.
 * ***************************************************************************
 */
function isStreamUpdatedPayload(value: unknown): value is StreamUpdatedPayload {
    if (typeof value !== "object" || value === null) return false;
    const payload = value as Record<string, unknown>;
    return typeof payload.file_id === "string"
        && Array.isArray(payload.audio_tracks)
        && payload.audio_tracks.every(isAudioTrackOption)
        && (payload.media === null || isFileMedia(payload.media));
}

/**
 * ***************************************************************************
 * Подписка формы просмотра торрента на уточнение стрима после фоновой
 * пробы сервера (`[torrents-media]: stream updated`): звуковые дорожки и
 * медиаданные появляются без повторного открытия файла.
 * @param form - Экземпляр формы.
 * @returns Функция отписки от события.
 * ***************************************************************************
 */
export function subscribeStreamUpdated(form: TorrentView): () => void {

    const handler: SocketEventHandler = (data: unknown): void => {

        try {

            if (!isStreamUpdatedPayload(data)) return;
            Logger.debug("[app][ws]::[torrents-media]: stream updated", data);
            applyStreamUpdate(form, data);

        } catch (error) {
            Logger.error(error);
        }

    };

    Socket.client.on("[torrents-media]: stream updated", handler);
    return () => {
        Socket.client.off("[torrents-media]: stream updated", handler);
    };

}
