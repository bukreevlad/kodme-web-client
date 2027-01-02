// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем functions
import { renderMediaChips } from "./render_file_info.js";
import { applyAudioTrack, setAudioTracks } from "./track_selection.js";
import { syncFileTree } from "./file_tree_state.js";

// Импортируем типы
import type { TorrentView } from "../index.js";
import type { TorrentAudioTrackOption, TorrentFileMedia } from "../../video/types.js";

/**
 * **************************************************************************
 * Полезная нагрузка push-события `[torrents-media]: stream updated`:
 * уточнённые после фоновой пробы звуковые дорожки и медиаданные файла.
 * **************************************************************************
 */
export interface StreamUpdatedPayload {

    /** Id файла торрента. */
    file_id: string;

    /** Уточнённые звуковые дорожки файла. */
    audio_tracks: TorrentAudioTrackOption[];

    /** Уточнённые медиаданные файла. */
    media: TorrentFileMedia | null;

}

/**
 * ***************************************************************************
 * Применение уточнения данных стрима к открытой форме: обновляет медиапилюли
 * и список звуковых дорожек, сохраняя выбранную дорожку (по внешнему файлу
 * либо позиции встроенной). Плеер не перезапускается.
 * @param form - Экземпляр формы.
 * @param payload - Данные push-события.
 * @returns void.
 * ***************************************************************************
 */
export function applyStreamUpdate(form: TorrentView, payload: StreamUpdatedPayload): void {

    try {

        const file = form.file;
        if (!file || file.id !== payload.file_id) return;

        // Медиаданные: пилюли файла и карточка торрента
        if (payload.media) {
            if (payload.media.duration_ms) file.duration_ms = payload.media.duration_ms;
            file.video_meta = payload.media;
            const cardFile = form.torrent.files?.find(item => item.id === file.id);
            if (cardFile && cardFile !== file) {
                if (payload.media.duration_ms) cardFile.duration_ms = payload.media.duration_ms;
                cardFile.video_meta = payload.media;
            }
            renderMediaChips(form);
        }

        // Выбранную дорожку ищем в новом списке по её признаку: внешняя —
        // по файлу, встроенная — по прежнему индексу среди встроенных
        const previous = form.activeAudioTrackIndex === null
            ? null
            : form.audioTracks.find(track => track.index === form.activeAudioTrackIndex) ?? null;
        const tracks = payload.audio_tracks;
        form.audioTracks = tracks;

        let next = tracks[0] ?? null;
        if (previous) {
            const matched = previous.file_index !== null
                ? tracks.find(track => track.file_index === previous.file_index)
                : tracks.find(track => track.file_index === null && track.index === previous.index)
                    ?? tracks.find(track => track.file_index === null);
            if (matched) next = matched;
        }
        form.activeAudioTrackIndex = next ? next.index : null;

        // Адаптер обновляется на месте: Video.js пересобирает меню «Звук»
        setAudioTracks(form, tracks);
        if (next) applyAudioTrack(form, next.index);
        syncFileTree(form);

    } catch (error) {
        Logger.error(error);
    }

}
