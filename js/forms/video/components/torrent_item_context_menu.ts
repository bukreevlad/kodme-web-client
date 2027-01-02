// Импортируем utils
import { readEventPoint } from "../../../utils/dom/read_event_point.js";

// Импортируем components
import { Overlay } from "../../../components/overlay/index.js";
import { createPopoverMenu } from "../../../components/overlay/popover_menu.js";
import { Toast } from "../../../components/toast.js";

// Импортируем forms
import { TorrentView } from "../../torrent-view/index.js";
import { TorrentEdit } from "../../torrent-edit/index.js";
import { TorrentManageInvites } from "../../torrent-manage-invites/index.js";

// Импортируем handlers
import { removeTorrentHandler } from "../handlers/remove_torrent.js";
import { refreshTmdbHandler } from "../handlers/refresh_tmdb.js";

// Импортируем типы
import type { PopoverMenuItem } from "../../../components/overlay/popover_menu.js";
import type { TorrentItem } from "../types.js";
import type { Video } from "../index.js";
import { getSessionUserId } from "../../main/functions/session_identity.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Открыть контекстное меню карточки торрента: просмотр, действия владельца
 * (редактирование, обновление TMDB, шаринг, удаление).
 * @param form - Экземпляр формы «Видео».
 * @param current - Данные торрента.
 * @param event - Событие мыши или касания (меню открывается в точке клика).
 * @returns void
 * ***************************************************************************
 */
export function openTorrentCardMenu(form: Video, current: TorrentItem, event: Event): void {

    // Определение списка элементов меню
    const menuItems: PopoverMenuItem[] = [];

    // menu item: просмотр торрента
    const watch: PopoverMenuItem = {
        text: t("forms.video.torrents.context_menu.watch"),
        iconName: "player-play",
        onClick: () => {

            // Без видеофайлов смотреть нечего (magnet до загрузки метаданных)
            const first = current.files?.find(file => file.is_video) ?? null;
            if (!first) {
                Toast.error(t("forms.video.torrents.toasts.no_files"));
                return;
            }

            new TorrentView({ torrent: current, file: first });

        }
    };

    // menu item: изменить название торрента
    const editName: PopoverMenuItem = {
        text: t("forms.video.torrents.context_menu.edit_name"),
        iconName: "pencil",
        onClick: () => new TorrentEdit({ torrent: current }, { insertInto: form.content })
    };

    // menu item: обновить данные фильма из TMDB
    const refreshTmdb: PopoverMenuItem = {
        text: t("forms.video.torrents.context_menu.refresh_tmdb"),
        iconName: "refresh",
        onClick: () => void refreshTmdbHandler(form, current)
    };

    // menu item: удалить торрент
    const remove: PopoverMenuItem = {
        text: t("forms.video.torrents.context_menu.remove"),
        iconName: "trash",
        onClick: () => void removeTorrentHandler(form, current)
    };

    // menu item: поделиться торрентом (приглашение-ссылка)
    const share: PopoverMenuItem = {
        text: t("forms.video.torrents.context_menu.share"),
        iconName: "share",
        onClick: () => new TorrentManageInvites({ torrentId: current.id, options: { insertInto: form.content } })
    };

    menuItems.push(watch);

    // Действия с карточкой доступны только автору торрента —
    // остальным они недоступны и на сервере
    if (current.owner_id === getSessionUserId()) {
        menuItems.push({ text: "", isSeparator: true }); // text обязателен типом пункта, при isSeparator не читается
        menuItems.push(editName);
        menuItems.push(refreshTmdb);
        menuItems.push(share);
        menuItems.push(remove);
    }

    // Координаты точки клика: меню открывается в месте вызова
    const point = readEventPoint(event);
    const x = point?.x ?? 0;
    const y = point?.y ?? 0;

    // Создание и открытие контекстного меню на карточке
    const contextMenu = new Overlay(createPopoverMenu(menuItems), {
        type: "popover",
        x: x,
        y: y
    });

    // Открываем меню
    contextMenu.open();

}
