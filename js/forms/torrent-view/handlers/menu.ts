// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { readEventPoint } from "../../../utils/dom/read_event_point.js";
import { getErrorMessage } from "../../../utils/helpers/error_util.js";

// Импортируем components
import { Overlay } from "../../../components/overlay/index.js";
import { createPopoverMenu } from "../../../components/overlay/popover_menu.js";
import { Toast } from "../../../components/toast.js";

// Импортируем core
import { FormsRegistry } from "../../../core/managers/forms_registry.js";

// Импортируем forms
import { RemoveTorrentDialog } from "../../video/dialogs/remove_torrent/index.js";
import { TorrentEdit } from "../../torrent-edit/index.js";
import { TorrentManageInvites } from "../../torrent-manage-invites/index.js";

// Импортируем requests
import { refreshTmdbRequest } from "../../video/requests/refresh_tmdb.js";
import { removeTorrentRequest } from "../../video/requests/remove_torrent.js";

// Импортируем functions
import { renderTmdb } from "../functions/render_file_info.js";

// Импортируем типы
import type { PopoverMenuItem } from "../../../components/overlay/popover_menu.js";
import type { TorrentView } from "../index.js";
import type { Video } from "../../video/index.js";
import { getSessionUserId } from "../../main/functions/session_identity.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Открыть контекстное меню формы просмотра торрента: обновить данные
 * фильма из TMDB и удалить торрент. Пункты действий видит только автор
 * торрента — остальным они недоступны и на сервере.
 * @param event - Событие мыши или касания (меню открывается в точке клика).
 * @param form - Экземпляр формы.
 * @returns void
 * ***************************************************************************
 */
export function menuHandler(event: Event, form: TorrentView): void {

    try {

        const torrent = form.torrent;
        const menuItems: PopoverMenuItem[] = [];

        // Действия с карточкой доступны только автору торрента
        if (torrent.owner_id === getSessionUserId()) {

            // menu item: изменить название торрента
            menuItems.push({
                text: t("forms.video.torrents.context_menu.edit_name"),
                iconName: "pencil",
                onClick: () => new TorrentEdit({ torrent: form.torrent }, { insertInto: form.modal?.content })
            });

            // menu item: обновить данные фильма из TMDB
            menuItems.push({
                text: t("forms.video.torrents.context_menu.refresh_tmdb"),
                iconName: "refresh",
                onClick: () => void refreshHandler(form)
            });

            // menu item: поделиться торрентом (приглашение-ссылка)
            menuItems.push({
                text: t("forms.video.torrents.context_menu.share"),
                iconName: "share",
                onClick: () => new TorrentManageInvites({ torrentId: form.torrent.id, options: { insertInto: form.modal?.content } })
            });

            // menu item: удалить торрент
            menuItems.push({
                text: t("forms.video.torrents.context_menu.remove"),
                iconName: "trash",
                onClick: () => void removeHandler(form)
            });

        }

        if (menuItems.length === 0) return;

        // Координаты точки клика: меню открывается в месте вызова
        const point = readEventPoint(event);
        const contextMenu = new Overlay(createPopoverMenu(menuItems), {
            type: "popover",
            x: point?.x ?? 0,
            y: point?.y ?? 0
        });

        // Открываем меню
        contextMenu.open();

    } catch (error) {
        Logger.error(error);
    }

}

/**
 * ***************************************************************************
 * Приватное: обновление метаданных фильма из TMDB — результат сразу
 * отрисовывается в форме просмотра.
 * @param form - Экземпляр формы.
 * @returns Promise без значения.
 * ***************************************************************************
 */
async function refreshHandler(form: TorrentView): Promise<void> {

    try {

        const tmdbId = form.torrent.tmdb_id !== undefined
            ? form.torrent.tmdb_id
            : (form.torrent.tmdb_meta?.tmdb_id ?? null);
        const response = await refreshTmdbRequest({
            torrent_id: form.torrent.id,
            tmdb_id: tmdbId,
            name: form.torrent.name
        });

        if (!response.status) return;

        if (!response.data?.tmdb_meta) {
            Toast.error(t("forms.video.torrents.toasts.tmdb_not_found"));
            return;
        }

        form.torrent.tmdb_meta = response.data.tmdb_meta;
        if (response.data.tmdb_id !== undefined) form.torrent.tmdb_id = response.data.tmdb_id;
        if (response.data.poster !== undefined) form.torrent.poster = response.data.poster;
        if (response.data.name) {
            form.torrent.name = response.data.name;
            const name = form.tpl?.querySelector<HTMLElement>(":scope [data-name]");
            if (name) name.textContent = form.torrent.name;
            if (form.modal) FormsRegistry.update(form.modal.options.id, {
                title: form.torrent.name,
                subtitle: t("forms.torrent_view.title")
            });
        }
        renderTmdb(form);

        // Обновляем карточку в списке раздела «Видео»
        const video = FormsRegistry.getOwner<Video>("video");
        video?.torrentStore.update(form.torrent.id, {
            ...form.torrent,
            tmdb_id: form.torrent.tmdb_id ?? null,
            tmdb_meta: form.torrent.tmdb_meta,
            poster: form.torrent.poster ?? null
        });

        Toast.success(t("forms.video.torrents.toasts.tmdb_updated"));

    } catch (error) {
        Logger.error(error);
        Toast.error(getErrorMessage(error) || t("forms.video.torrents.toasts.tmdb_not_found"));
    }

}

/**
 * ***************************************************************************
 * Приватное: удаление торрента с подтверждением — после удаления форма
 * просмотра закрывается, карточка снимается из списка.
 * @param form - Экземпляр формы.
 * @returns Promise без значения.
 * ***************************************************************************
 */
async function removeHandler(form: TorrentView): Promise<void> {

    try {

        const dialogConfirm = new RemoveTorrentDialog({
            torrentId: form.torrent.id,
            insertInto: form.modal?.content,
            callback: async (response) => {

                try {

                    // Если пользователь отказался — ничего не делаем
                    if (!response) return;

                    const result = await removeTorrentRequest({ torrent_id: form.torrent.id });
                    if (!result.status) return;

                    // Закрываем диалог и форму просмотра
                    dialogConfirm?.modal?.close();
                    form.modal?.close();

                    // Toast
                    Toast.success(t("forms.video.torrents.toasts.removed"));

                    // Снимаем карточку из списка раздела «Видео»
                    const video = FormsRegistry.getOwner<Video>("video");
                    video?.torrentStore.remove(form.torrent.id);

                } catch (error) {
                    Logger.error(error);
                    Toast.error(getErrorMessage(error) || t("forms.video.torrents.toasts.remove_error"));
                }

            }
        });

    } catch (error) {
        Logger.error(error);
        Toast.error(getErrorMessage(error) || t("forms.video.torrents.toasts.remove_error"));
    }

}
