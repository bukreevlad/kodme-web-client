// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { t } from "../../../utils/i18n/index.js";

// Импортируем components
import { FileTree } from "../../../components/file_tree.js";

// Импортируем functions
import { playFile } from "./play_file.js";
import { activateSubtitleTrack, selectAudioTrack } from "./track_selection.js";
import { syncFileTree } from "./file_tree_state.js";

// Импортируем типы
import type { FileTreeFile, FileTreeSelectableKind } from "../../../components/file_tree.js";
import type { TorrentView } from "../index.js";
import type { TorrentFileInfo } from "../../video/types.js";

/**
 * ***************************************************************************
 * Приватное: имя файла без расширения (нижний регистр) для сопоставления
 * внешних аудио/субтитров с видео.
 * @param path - Путь файла.
 * @returns Имя без расширения.
 * ***************************************************************************
 */
function baseNameNoExt(path: string): string {
    const name = path.replace(/\\/g, "/").toLowerCase().split("/").pop() ?? "";
    const dot = name.lastIndexOf(".");
    return dot > 0 ? name.slice(0, dot) : name;
}

/**
 * ***************************************************************************
 * Приватное: маркеры эпизода в имени видео (`[05]`, `S01E05`).
 * @param name - Имя файла без расширения (нижний регистр).
 * @returns Маркеры эпизода.
 * ***************************************************************************
 */
function episodeMarkers(name: string): string[] {
    const markers: string[] = [];
    for (const match of name.matchAll(/\[(\d{1,2})\]/g)) {
        const value = match[1];
        if (value) markers.push(`[${value}]`);
    }
    for (const match of name.matchAll(/s(\d{1,2})e(\d{1,2})/g)) {
        if (match[0]) markers.push(match[0]);
    }
    return markers;
}

/**
 * ***************************************************************************
 * Приватное: найти видеофайл, к которому относится внешний аудиофайл или
 * субтитр (по имени или маркеру эпизода).
 * @param files - Файлы торрента.
 * @param mediaFile - Внешний аудиофайл или субтитр.
 * @returns Подходящий видеофайл либо null.
 * ***************************************************************************
 */
function findVideoForMedia(files: TorrentFileInfo[], mediaFile: TorrentFileInfo): TorrentFileInfo | null {

    const mediaBase = baseNameNoExt(mediaFile.path);
    let markerMatch: TorrentFileInfo | null = null;

    for (const file of files) {
        if (!file.is_video) continue;
        const videoBase = baseNameNoExt(file.path);
        const direct = mediaBase === videoBase
            || mediaBase.startsWith(`${videoBase}.`)
            || mediaBase.startsWith(`${videoBase} `)
            || mediaBase.startsWith(`${videoBase}_`)
            || mediaBase.startsWith(`${videoBase}-`);
        if (direct) return file;
        if (!markerMatch) {
            const markers = episodeMarkers(videoBase);
            if (markers.length > 0 && markers.every(marker => mediaBase.includes(marker))) {
                markerMatch = file;
            }
        }
    }

    return markerMatch;

}

/**
 * ***************************************************************************
 * Приватное: обработка выбора файла в дереве.
 * @param form - Экземпляр формы.
 * @param file - Выбранный файл.
 * @param kind - Тип файла.
 * @returns Promise без значения.
 * ***************************************************************************
 */
async function handleFileSelect(form: TorrentView, file: TorrentFileInfo, kind: FileTreeSelectableKind): Promise<void> {

    // Видео — воспроизведение выбранного файла
    if (kind === "video") {
        if (form.file?.id !== file.id) {
            await playFile(form, file);
        }
        syncFileTree(form);
        return;
    }

    // Аудио/субтитры: подключаем к текущему видео либо переключаем видео
    // на соответствующую серию/файл
    const files = form.torrent.files ?? [];
    const matchedVideo = findVideoForMedia(files, file);
    if (matchedVideo && form.file?.id !== matchedVideo.id) {
        await playFile(form, matchedVideo, kind === "audio"
            ? { audioFileIndex: file.file_index }
            : { subtitleFileIndex: file.file_index });
        syncFileTree(form);
        return;
    }

    if (!matchedVideo || form.file?.id !== matchedVideo.id) return;

    if (kind === "audio") {
        const track = form.audioTracks.find(item => item.file_index === file.file_index);
        if (track) selectAudioTrack(form, track.index);
    } else {
        const track = form.subtitleTracks.find(item => item.file_index === file.file_index);
        if (track) activateSubtitleTrack(form, track.index);
    }

    syncFileTree(form);

}

/**
 * ***************************************************************************
 * Создание и монтирование дерева файлов формы просмотра торрента.
 * @param form - Экземпляр формы.
 * @returns void.
 * ***************************************************************************
 */
export function initFileTree(form: TorrentView): void {

    const root = form.tpl?.querySelector<HTMLElement>(":scope [data-files]");
    if (!root) return;

    const files = form.torrent.files ?? [];
    const tree = new FileTree({
        files,
        ariaLabel: t("forms.torrent_view.files"),
        onSelect: (file: FileTreeFile, kind: FileTreeSelectableKind) => {
            const torrentFile = files.find(item => item.id === file.id);
            if (!torrentFile) return;
            return handleFileSelect(form, torrentFile, kind);
        }
    });

    form.fileTree?.destroy();
    form.fileTree = tree;
    root.replaceChildren(tree.element);
    syncFileTree(form);

    Logger.debug("[app][torrent-view]: дерево файлов построено");

}
