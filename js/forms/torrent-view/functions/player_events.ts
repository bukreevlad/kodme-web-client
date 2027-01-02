// Импортируем handlers
import { wideHandler } from "../handlers/wide.js";

// Импортируем типы
import type { TorrentView } from "../index.js";

/**
 * ***************************************************************************
 * PLAYER_EVENTS - события плеера формы просмотра торрента.
 *
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function playerEvents(form: TorrentView): void {

    // Событие при начале проигрывания
    form.player?.on("play", () => {
        window.dispatchEvent(new CustomEvent("[app][audio]::media-play", {
            detail: {
                type: "video",
                id: form.file?.id
            }
        }));
    });

    // Переключатель ширины сцены в контролах плеера: плеер шлет новое
    // состояние, а форма переводит атрибут data-video-wide на корне
    form.player?.on("wide-toggle", (wide) => wideHandler(form, wide === true));

}
