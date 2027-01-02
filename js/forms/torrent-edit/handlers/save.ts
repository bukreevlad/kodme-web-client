// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { getErrorMessage } from "../../../utils/helpers/error_util.js";
import { FormsRegistry } from "../../../core/managers/forms_registry.js";

// Импортируем components
import { Toast } from "../../../components/toast.js";

// Импортируем requests
import { setNameRequest } from "../../video/requests/set_name.js";

// Импортируем типы
import type { TorrentEdit } from "../index.js";
import type { Video } from "../../video/index.js";
import type { TorrentView } from "../../torrent-view/index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Сохранение названия и id фильма TMDB из формы редактирования: данные
 * обновляются в карточке списка и в открытой форме просмотра.
 * @param form - Экземпляр формы.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function saveNameHandler(form: TorrentEdit): Promise<void> {

    try {

        const input = form.tpl?.querySelector<HTMLInputElement>(":scope [name=\"name\"]");
        const name = input?.value.trim() ?? "";

        // Пустое имя не сохраняем
        if (!name) return;

        // Id TMDB: пусто — очистить; иначе положительное целое число
        const tmdbInput = form.tpl?.querySelector<HTMLInputElement>(":scope [name=\"tmdb_id\"]");
        const tmdbRaw = tmdbInput?.value.trim() ?? "";
        let tmdbId: number | null = null;
        if (tmdbRaw) {
            const parsed = /^\d+$/.test(tmdbRaw) ? Number(tmdbRaw) : NaN;
            if (!Number.isSafeInteger(parsed) || parsed <= 0 || parsed > 2147483647) {
                Toast.error(t("forms.torrent_edit.errors.tmdb_id_invalid"));
                return;
            }
            tmdbId = parsed;
        }

        // Запрос на сервер
        const result = await setNameRequest({
            torrent_id: form.torrent.id,
            name: name,
            tmdb_id: tmdbId
        });
        if (!result.status) return;

        // Закрываем форму
        form.modal?.close();

        // Toast
        Toast.success(t("forms.video.torrents.toasts.name_updated"));

        // Обновляем карточку в списке раздела «Видео»
        const savedName = result.data?.name ?? name;
        const savedTmdbId = result.data?.tmdb_id !== undefined ? result.data.tmdb_id : tmdbId;
        const video = FormsRegistry.getOwner<Video>("video");
        video?.torrentStore.update(form.torrent.id, {
            ...form.torrent,
            name: savedName,
            tmdb_id: savedTmdbId
        });

        // Новое имя и id в открытой форме просмотра
        const view = FormsRegistry.getOwner<TorrentView>(`torrent-view:${form.torrent.id}`);
        if (view) {
            view.torrent.name = savedName;
            view.torrent.tmdb_id = savedTmdbId;
            const nameNode = view.tpl?.querySelector(":scope [data-name]");
            if (nameNode) nameNode.textContent = savedName;
            if (view.modal) FormsRegistry.update(view.modal.options.id, {
                title: savedName,
                subtitle: t("forms.torrent_view.title")
            });
        }

    } catch (error) {
        Logger.error(error);
        Toast.error(getErrorMessage(error) || t("forms.video.torrents.toasts.name_error"));
    }

}
