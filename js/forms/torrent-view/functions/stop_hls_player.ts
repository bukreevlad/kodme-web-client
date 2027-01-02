// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем типы
import type { TorrentView } from "../index.js";

/**
 * ***************************************************************************
 * STOP_HLS_PLAYER - остановка HLS-движка формы просмотра торрента.
 *
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function stopHLSPlayer(form: TorrentView): void {

    try {

        // Отключаем движок hls
        const engine = form.streamEngine;
        if (engine?.kind === "hls") {

            // Сначала отпускаем адаптер уровней: Video.js перестаёт
            // считать медиа «умеющим renditions» до уничтожения hls.js
            form.player?.detachHls();

            engine.player.destroy();
            form.streamEngine = null;
        }

        // Отключаем видео элемент
        if (form.video) {
            form.video.pause();
            form.video.removeAttribute("src");
        }

    } catch (error) {
        Logger.error(error);
    }

}
