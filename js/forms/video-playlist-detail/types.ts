// Импортируем utils
import type { StoreItem } from "../../utils/store.js";

// Импортируем типы
import type { VideoItem } from "../video/types.js";

/**
 * Строка содержимого плейлиста в хранилище формы: позиция + meta видео.
 */
export interface VideoPlaylistItemRow extends StoreItem {

    /** Id строки элемента (UUID сервера; он же id записи стора). */
    id: string;

    /** Id видео. */
    video_id: string;

    /** Позиция в плейлисте (порядок воспроизведения). */
    position: number;

    /** Дата добавления. */
    added_at?: string | undefined;

    /** Meta видео (файл, обложка, автор). */
    video: VideoItem;

}

/**
 * Сырая строка элемента из ответа `[video-playlist]: get items`.
 */
export interface VideoPlaylistItemPayload {

    /** Id строки элемента. */
    item_id: string;

    /** Id видео. */
    video_id: string;

    /** Позиция в плейлисте. */
    position: number;

    /** Дата добавления. */
    added_at?: string | undefined;

    /** Meta видео. */
    video: VideoItem;

}

/**
 * ***************************************************************************
 * Сужение payload'а до строки содержимого плейлиста.
 * @param payload - Полезная нагрузка события стора.
 * @returns true, если это строка с id-строкой и видео.
 ***************************************************************************
 */
export function isVideoPlaylistItemRow(payload: unknown): payload is VideoPlaylistItemRow {
    return typeof payload === "object" &&
        payload !== null &&
        "id" in payload &&
        typeof payload.id === "string" &&
        "video" in payload;
}
