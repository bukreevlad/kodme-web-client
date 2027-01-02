// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { getErrorMessage } from "../../../utils/helpers/error_util.js";

// Импортируем components
import { Toast } from "../../../components/toast.js";

// Импортируем requests
import { refreshTmdbRequest } from "../requests/refresh_tmdb.js";

// Импортируем типы
import type { TorrentItem } from "../types.js";
import type { Video } from "../index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Обновление метаданных фильма из TMDB для карточки торрента: поиск идёт
 * по имени торрента, результат сохраняется в карточку и стор
 * (форма просмотра показывает его при следующем открытии).
 * @param form - Экземпляр формы.
 * @param torrent - Данные торрента.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function refreshTmdbHandler(form: Video, torrent: TorrentItem): Promise<void> {

    try {

        // Запрос на сервер: id TMDB, если известен, иначе поиск по названию
        const tmdbId = torrent.tmdb_id !== undefined
            ? torrent.tmdb_id
            : (torrent.tmdb_meta?.tmdb_id ?? null);
        const response = await refreshTmdbRequest({
            torrent_id: torrent.id,
            tmdb_id: tmdbId,
            name: torrent.name
        });

        // Проверка запроса
        if (!response.status) return;

        // Ничего не найдено — карточка не меняется
        if (!response.data?.tmdb_meta) {
            Toast.error(t("forms.video.torrents.toasts.tmdb_not_found"));
            return;
        }

        // Обновляем карточку в сторе (обложка из хранилища, если пришла)
        form.torrentStore.update(torrent.id, {
            ...torrent,
            name: response.data.name ?? torrent.name,
            tmdb_id: response.data.tmdb_id !== undefined ? response.data.tmdb_id : (torrent.tmdb_id ?? null),
            tmdb_meta: response.data.tmdb_meta,
            poster: response.data.poster !== undefined ? response.data.poster : (torrent.poster ?? null)
        });

        // Toast
        Toast.success(t("forms.video.torrents.toasts.tmdb_updated"));

    } catch (error) {
        Logger.error(error);
        Toast.error(getErrorMessage(error) || t("forms.video.torrents.toasts.tmdb_not_found"));
    }

}
