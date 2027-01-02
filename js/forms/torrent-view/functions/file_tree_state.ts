// Импортируем типы
import type { TorrentView } from "../index.js";

/**
 * ***************************************************************************
 * Синхронизация дерева файлов с текущим состоянием формы: раскрывает
 * папки-предки активного видео и подсвечивает активные видео, аудио и
 * субтитры.
 * @param form - Экземпляр формы.
 * @returns void.
 * ***************************************************************************
 */
export function syncFileTree(form: TorrentView): void {

    const tree = form.fileTree;
    if (!tree) return;

    tree.expandForFile(form.file?.path);

    const activeAudio = form.activeAudioTrackIndex === null
        ? null
        : form.audioTracks.find(track => track.index === form.activeAudioTrackIndex) ?? null;
    const activeSubtitle = form.activeSubtitleIndex === null
        ? null
        : form.subtitleTracks.find(track => track.index === form.activeSubtitleIndex) ?? null;

    tree.setActive({
        videoId: form.file?.id ?? null,
        audioFileIndex: activeAudio?.file_index ?? null,
        subtitleFileIndex: activeSubtitle?.file_index ?? null
    });

}
