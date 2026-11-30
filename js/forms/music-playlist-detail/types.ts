// Импортируем utils
import type { StoreItem } from "../../utils/store.js";

// Импортируем типы
import type { MusicTrack } from "../music/types.js";

/**
 * Строка содержимого музыкального плейлиста в хранилище формы:
 * позиция + meta трека.
 */
export interface MusicPlaylistItemRow extends StoreItem {

    /** Id строки элемента (UUID сервера; он же id записи стора). */
    id: string;

    /** Id трека. */
    track_id: string;

    /** Позиция в плейлисте (порядок воспроизведения). */
    position: number;

    /** Дата добавления. */
    added_at?: string | undefined;

    /** Meta трека (файл, обложка, автор). */
    track: MusicTrack;

}

/**
 * Сырая строка элемента из ответа `[music-playlist]: get items`.
 */
export interface MusicPlaylistItemPayload {

    /** Id строки элемента. */
    item_id: string;

    /** Id трека. */
    track_id: string;

    /** Позиция в плейлисте. */
    position: number;

    /** Дата добавления. */
    added_at?: string | undefined;

    /** Meta трека. */
    track: MusicTrack;

}

/**
 * ***************************************************************************
 * Сужение payload'а до строки содержимого музыкального плейлиста.
 * @param payload - Полезная нагрузка события стора.
 * @returns true, если это строка с id-строкой и треком.
 ***************************************************************************
 */
export function isMusicPlaylistItemRow(payload: unknown): payload is MusicPlaylistItemRow {
    return typeof payload === "object" &&
        payload !== null &&
        "id" in payload &&
        typeof payload.id === "string" &&
        "track" in payload;
}
