// Импортируем сторонние пакеты
import Hls from "hls.js";

// Импортируем utils
import { TorrentAudioTracks } from "../../../utils/video/audio_tracks.js";

// Импортируем functions
import { syncFileTree } from "./file_tree_state.js";

// Импортируем типы
import type { TorrentView } from "../index.js";
import type { TorrentAudioTrackOption } from "../../video/types.js";


/**
 * ***************************************************************************
 * Подключение/обновление адаптера звуковых дорожек файла. Адаптер ставится
 * на HLS-выдачу всегда, даже с 0–1 дорожками: Video.js запоминает список на
 * `loadstart`, и позже push-событие сервера обновляет его на месте.
 * @param form - Экземпляр формы.
 * @param tracks - Звуковые дорожки из ответа get stream / stream updated.
 * @returns void.
 * ***************************************************************************
 */
export function setAudioTracks(form: TorrentView, tracks: TorrentAudioTrackOption[]): void {

    const player = form.player;
    if (!player) return;

    // Прогрессивная выдача идёт одним потоком — меню звука не нужно
    if (form.streamFormat !== "hls" || !form.streamUrl) {
        player.detachAudioTracks();
        return;
    }

    const existing = player.audioTracks;
    if (existing instanceof TorrentAudioTracks) {
        existing.setTracks(tracks, form.activeAudioTrackIndex ?? 0);
        return;
    }

    player.attachAudioTracks(new TorrentAudioTracks({
        tracks: tracks,
        selectedIndex: form.activeAudioTrackIndex ?? 0,
        onSelect: (index) => {
            // Аудиогруппы HLS: переключение мгновенное, без перезапуска выдачи
            applyAudioTrack(form, index);
        }
    }));

}

/**
 * ***************************************************************************
 * Применение выбранной аудиодорожки к hls.js. Если список AUDIO-дорожек
 * master-плейлиста ещё не разобран, выбор применится по готовности.
 * @param form - Экземпляр формы.
 * @param index - Индекс звуковой дорожки в общем списке.
 * @returns void.
 * ***************************************************************************
 */
export function applyAudioTrack(form: TorrentView, index: number): void {

    form.activeAudioTrackIndex = index;

    const engine = form.streamEngine;
    if (engine?.kind === "hls") {
        const player = engine.player;
        const apply = (): void => {
            if (!player.audioTracks || index < 0 || index >= player.audioTracks.length) return;
            if (player.audioTrack !== index) player.audioTrack = index;
        };
        if (player.audioTracks && index < player.audioTracks.length) {
            apply();
        } else {
            player.once(Hls.Events.MANIFEST_PARSED, apply);
            player.once(Hls.Events.AUDIO_TRACKS_UPDATED, apply);
        }
    }

    syncFileTree(form);

}

/**
 * ***************************************************************************
 * Выбор аудиодорожки (из дерева файлов или меню): обновляет адаптер меню
 * «Звук» и переключает hls.js.
 * @param form - Экземпляр формы.
 * @param index - Индекс звуковой дорожки в общем списке.
 * @returns void.
 * ***************************************************************************
 */
export function selectAudioTrack(form: TorrentView, index: number): void {

    const adapter = form.player?.audioTracks;
    if (adapter instanceof TorrentAudioTracks) adapter.setSelectedIndex(index);
    applyAudioTrack(form, index);

}

/**
 * ***************************************************************************
 * Подключение файла субтитров: включается соответствующая дорожка <track>,
 * остальные отключаются.
 * @param form - Экземпляр формы.
 * @param index - Индекс дорожки субтитров из ответа get stream.
 * @returns void.
 * ***************************************************************************
 */
export function activateSubtitleTrack(form: TorrentView, index: number): void {

    form.activeSubtitleIndex = index;

    const video = form.video;
    if (video) {
        video.querySelectorAll<HTMLTrackElement>("track").forEach(trackElement => {
            const trackIndex = Number(trackElement.dataset.trackIndex ?? -1);
            const track = trackElement.track;
            if (!track) return;
            track.mode = trackIndex === index ? "showing" : "disabled";
        });
    }

    syncFileTree(form);

}
