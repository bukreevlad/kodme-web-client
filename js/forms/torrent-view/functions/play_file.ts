// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { DurationFormatter } from "../../../utils/date/duration_formatter.js";
import { t } from "../../../utils/i18n/index.js";

// Импортируем components
import { Toast } from "../../../components/toast.js";

// Импортируем requests
import { getStreamRequest } from "../../video/requests/get_stream.js";

// Импортируем functions
import { saveProgress } from "./save_progress.js";
import { startHLSPlayer } from "./start_hls_player.js";
import { stopHLSPlayer } from "./stop_hls_player.js";
import { renderMediaChips } from "./render_file_info.js";
import { activateSubtitleTrack, applyAudioTrack, selectAudioTrack, setAudioTracks } from "./track_selection.js";
import { syncFileTree } from "./file_tree_state.js";

// Импортируем типы
import type { TorrentView } from "../index.js";
import type { TorrentFileInfo, TorrentSubtitleTrack } from "../../video/types.js";

/**
 * ***************************************************************************
 * Воспроизведение файла торрента в плеере формы: URL стрима выдаётся
 * с подписанным токеном. Браузерные контейнеры (mp4/webm) читаются по
 * HTTP Range, остальные (mkv/avi и т.п.) идут HLS-сегментами через hls.js.
 * Недосмотренный файл предлагается продолжить с сохранённой позиции.
 * @param form - Экземпляр формы.
 * @param file - Файл торрента.
 * @param selection - Выбор внешней аудиодорожки/субтитров при переключении
 *                    на соответствующее видео из дерева файлов.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function playFile(
    form: TorrentView,
    file: TorrentFileInfo,
    selection?: { audioFileIndex?: number | null; subtitleFileIndex?: number | null }
): Promise<void> {

    try {

        // Смена файла: прогресс предыдущего сохраняем перед переключением
        if (form.file && form.file.id !== file.id) {
            await saveProgress(form, true);
        }

        // Запрос URL стрима (токен короткого срока) и прогресса просмотра
        const response = await getStreamRequest({ file_id: file.id });
        const url = response.data?.url;
        if (!url) return;

        // Запоминаем воспроизводимый файл только после успешного ответа
        form.file = file;

        // Дорожки и формат текущего файла: встроенные/внешние звук и субтитры
        const audioTracks = response.data?.audio_tracks ?? [];
        const subtitleTracks = response.data?.subtitle_tracks ?? [];
        form.audioTracks = audioTracks;
        form.subtitleTracks = subtitleTracks;
        form.activeAudioTrackIndex = 0;
        form.activeSubtitleIndex = null;
        form.streamUrl = url;
        form.streamFormat = response.data?.format ?? null;

        // Дорожки подключаются ДО запуска загрузки: Video.js запоминает
        // адаптер на loadstart, дальше его обновляют push-события сервера
        setSubtitles(form, subtitleTracks);
        setAudioTracks(form, audioTracks);

        // Источник плеера: HLS (сегменты) либо прогрессивный файл; прошлый
        // HLS-движок останавливаем до смены источника
        if (response.data?.format === "hls") {
            await startHLSPlayer(form, url);
        } else {
            stopHLSPlayer(form);
            if (form.player) form.player.src = url;
            void form.player?.play();
        }

        // Выбор дорожки из дерева файлов при переключении видео
        if (selection?.audioFileIndex != null) {
            const audio = audioTracks.find(track => track.file_index === selection.audioFileIndex);
            if (audio) selectAudioTrack(form, audio.index);
        }
        if (selection?.subtitleFileIndex != null) {
            const subtitle = subtitleTracks.find(track => track.file_index === selection.subtitleFileIndex);
            if (subtitle) activateSubtitleTrack(form, subtitle.index);
        }
        syncFileTree(form);

        // Медиаданные пробы: заполняем пилюли файла (длительность, кодеки)
        const media = response.data?.media;
        if (media) {
            if (media.duration_ms) file.duration_ms = media.duration_ms;
            file.video_meta = media;
            renderMediaChips(form);
        }

        // Плашка «Продолжить просмотр» по центру кадра
        showResumeOverlay(form, response.data?.progress ?? null);

    } catch (error) {
        Logger.error(error);
        Toast.error(t("forms.video.torrents.toasts.stream_error"));
    }

}

/**
 * ***************************************************************************
 * Приватное: дорожки субтитров на <video> формы (внешние файлы торрента).
 * @param form - Экземпляр формы.
 * @param tracks - Дорожки субтитров (пусто — субтитров нет).
 * ***************************************************************************
 */
function setSubtitles(form: TorrentView, tracks: TorrentSubtitleTrack[]): void {

    const video = form.video;
    if (!video) return;

    video.querySelectorAll("track").forEach(track => track.remove());

    for (const sub of tracks) {
        const track = document.createElement("track");
        track.kind = "subtitles";
        track.srclang = sub.language ?? "";
        track.label = sub.label ?? t("forms.torrent_view.subtitles");
        track.src = sub.url;
        track.dataset.trackIndex = String(sub.index);
        track.dataset.fileIndex = sub.file_index !== null ? String(sub.file_index) : "";
        track.dataset.path = sub.path ?? "";
        video.appendChild(track);
    }

}

/**
 * ***************************************************************************
 * Приватное: плашка «Продолжить просмотр» по центру кадра. Показывается для
 * недосмотренных файлов с заметной позицией; выбор кнопки скрывает плашку
 * и продолжает фильм с выбранного места.
 * @param form - Экземпляр формы.
 * @param progress - Прогресс просмотра (null — файл не смотрели).
 * ***************************************************************************
 */
function showResumeOverlay(form: TorrentView, progress: { position_ms: number; finished: boolean } | null): void {

    const overlay = form.tpl?.querySelector<HTMLElement>(":scope [data-resume]");
    const resume = overlay?.querySelector<HTMLElement>(":scope [action-resume]");
    const restart = overlay?.querySelector<HTMLElement>(":scope [action-restart]");
    if (!overlay || !resume || !restart) return;

    // Позиция с прошлого раза: заметная и не в конце файла
    const positionMs = progress && !progress.finished && progress.position_ms > 30_000
        ? progress.position_ms
        : 0;

    const hide = (): void => {
        overlay.classList.add("hidden");
        overlay.classList.remove("flex");
    };

    if (!positionMs) {
        hide();
        return;
    }

    // До выбора фильм на паузе: плашка не должна упускать начало сюжета
    overlay.classList.remove("hidden");
    overlay.classList.add("flex");
    void form.player?.pause();
    setButtonText(
        resume,
        `${t("forms.torrent_view.resume")} ${new DurationFormatter(positionMs).getFormattedDuration({ includeDays: false })}`
    );

    resume.onclick = () => {
        hide();
        void form.player?.seek(positionMs / 1000);
        void form.player?.play();
    };

    restart.onclick = () => {
        hide();
        void form.player?.seek(0);
        void form.player?.play();
    };

}

/**
 * ***************************************************************************
 * Приватное: заменить текстовую часть кнопки, сохранив её иконку.
 * @param button - Кнопка.
 * @param text - Новый текст.
 * @returns void.
 * ***************************************************************************
 */
function setButtonText(button: HTMLElement, text: string): void {

    const textNode = Array.from(button.childNodes).find(node => node.nodeType === Node.TEXT_NODE);
    if (textNode) textNode.textContent = text;
    else button.appendChild(document.createTextNode(text));

}
