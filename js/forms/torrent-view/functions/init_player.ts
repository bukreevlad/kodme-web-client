// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем components
import { VideoPlayer } from "../../../components/video_player.js";
import { Toast } from "../../../components/toast.js";

// Импортируем functions
import { playerEvents } from "./player_events.js";
import { globalEvents } from "./global_events.js";
import { saveProgress } from "./save_progress.js";
import { playFile } from "./play_file.js";

// Импортируем типы
import type { TorrentView } from "../index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * INIT_PLAYER - создание плеера формы просмотра торрента.
 *
 * VideoPlayer монтируется в сцену формы (создание до вставки в DOM ломает
 * стили скина — как в broadcast-play/functions/init_player) и сразу
 * стартует воспроизведение выбранного файла.
 *
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function initPlayer(form: TorrentView): void {

    // Плеер уже есть — повторный вызов не пересобирает ничего
    if (form.player) return;

    // Создаем плеер: VideoPlayer оборачивает нативный <video>
    form.player = new VideoPlayer({
        insertInto: form.videoMount,
        options: {
            variant: "full",
            autoplay: true,
            playsinline: true,
            ratio: "16:9",
            wideControl: true,
            speedControl: false
        }
    });

    // Прослушиватели
    playerEvents(form);
    globalEvents(form);

    // Прогресс просмотра: плановое сохранение по таймкоду и финальное —
    // по концу файла
    form.player.on("timeupdate", () => { void saveProgress(form); });
    form.player.on("ended", () => { void saveProgress(form, true, true); });

    // Файл выбран — стартуем воспроизведение
    if (form.file) {
        void playFile(form, form.file);
    } else {
        Toast.error(t("forms.video.torrents.toasts.no_files"));
    }

}
