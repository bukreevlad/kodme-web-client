// Импортируем типы
import type { AudioPlayerTrack } from "../../../utils/audio/audio_player.js";
import type { Music } from "../index.js";
import type { MusicTrack, TrackFilePayload } from "../types.js";

/**
 * ***************************************************************************
 * Метадата файла для трека плеера: теги, превью обложки и осциллограмма —
 * плеер рисует по ним обложку и волну (null/пустые значения не класться,
 * контракт плеера — только присутствующие поля).
 * @param file - Файл трека из meta записи.
 * @returns Метадата плеера либо undefined, если метадаты нет.
 * ***************************************************************************
 */
export function toPlayerMetadata(file: TrackFilePayload): AudioPlayerTrack["metadata"] | undefined {

    const md = file.metadata;
    if (!md) return undefined;

    const metadata: NonNullable<AudioPlayerTrack["metadata"]> = {};

    // Теги плеер читает как строки — пустые значения не класться
    const tags: { artist?: string; title?: string } = {};
    if (md.tags?.artist) tags.artist = md.tags.artist;
    if (md.tags?.title) tags.title = md.tags.title;
    if (Object.keys(tags).length > 0) metadata.tags = tags;

    // Обложка, осциллограмма и LQIP-подложка: валидные значения
    if (md.thumbnails?.length) metadata.thumbnails = md.thumbnails;
    if (md.wave_form?.length) metadata.wave_form = md.wave_form;
    if (md.placeholder) metadata.placeholder = md.placeholder;

    return Object.keys(metadata).length > 0 ? metadata : undefined;

}

/**
 * ***************************************************************************
 * Запуск воспроизведения трека: вся вкладка «Треки» становится очередью
 * глобального плеера (next/prev/shuffle и мини-плеер — его механика).
 *
 * Повторный клик по уже играющему треку переключает паузу — так же, как
 * в строках аудио профилей каналов.
 *
 * @param form - Экземпляр формы.
 * @param row - Строка трека, по которой кликнули.
 * ***************************************************************************
 */
export function playTrackQueue(form: Music, row: MusicTrack): void {

    // Клик без файла — воспроизводить нечего
    const currentFile = row.file;
    if (!currentFile?.id) return;

    // Этот же трек уже играет — переключаем Play/Pause
    if (window.audioPlayer.audioData?.id === currentFile.id) {
        void window.audioPlayer.toggle();
        return;
    }

    // Собираем очередь из всей вкладки (порядок списка = порядок страницы).
    // Контракт трека плеера: id — id документа (на нём сверяется активность
    // строк), token — доступ к файлу, title/author — для шапки и мини-плеера
    const tracks: AudioPlayerTrack[] = [];

    for (const item of form.trackStore.getAll()) {

        const file = item.file;
        if (!file?.id || !file.token) continue;

        const tags = file.metadata?.tags;
        const track: AudioPlayerTrack = {
            id: file.id,
            token: file.token,
            title: tags?.title ?? item.title ?? undefined,
            author: tags?.artist ?? item.artist ?? undefined
        };

        // Метадата (обложка, волна, теги) — по ним плеер рисует картинку
        // и осциллограмму; без неё мини-плеер и полный пустуют
        const metadata = toPlayerMetadata(file);
        if (metadata) track.metadata = metadata;

        tracks.push(track);

    }

    // Стартовый индекс — кликнутая запись; если её нет в очереди — первая
    const index = Math.max(0, tracks.findIndex((track) => track.id === currentFile.id));

    // Запуск: мини-плеер монтируется сам (по образцу channel-profile/аудио)
    void window.audioPlayer.play(tracks, null, { after: true }, index);

}
