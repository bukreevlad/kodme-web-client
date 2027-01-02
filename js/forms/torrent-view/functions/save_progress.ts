// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем requests
import { setProgressRequest } from "../../video/requests/set_progress.js";

// Импортируем типы
import type { TorrentView } from "../index.js";

/** Минимальный интервал планового сохранения прогресса (мс). */
const SAVE_INTERVAL_MS = 10000;

/** Время последнего сохранения по id файла (троттлинг плановых сохранений). */
const savedAt = new Map<string, number>();

/**
 * ***************************************************************************
 * Сохранение прогресса просмотра файла торрента (`[torrents-media]: set
 * progress`). Плановые вызовы (timeupdate) троттлятся интервалом, форс —
 * при смене файла, закрытии формы и конце просмотра.
 * @param form - Экземпляр формы.
 * @param force - Сохранить без учёта троттлинга.
 * @param finished - Файл просмотрен до конца.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function saveProgress(form: TorrentView, force = false, finished = false): Promise<void> {

    try {

        // Без файла и плеера сохранять нечего
        const file = form.file;
        const player = form.player;
        if (!file || !player) return;

        // Плановое сохранение — не чаще интервала
        const now = Date.now();
        if (!force && now - (savedAt.get(file.id) ?? 0) < SAVE_INTERVAL_MS) return;
        savedAt.set(file.id, now);

        // Позиция в мс
        await setProgressRequest({
            file_id: file.id,
            position_ms: Math.floor((player.currentTime || 0) * 1000),
            finished: finished
        });

    } catch (error) {
        // Прогресс — вспомогательные данные: его потеря не рушит просмотр
        Logger.error(error);
    }

}
