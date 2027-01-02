// Импортируем config
import { isVideoTabEnabled } from "../../../config/modules.js";

// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем components
import { Overlay } from "../../../components/overlay/index.js";
import { createPopoverMenu } from "../../../components/overlay/popover_menu.js";

// Импортируем forms
import { BroadcastCreate } from "../../broadcast-create/index.js";
import { BroadcastsSettings } from "../../broadcasts-settings/index.js";
import { VideoCreate } from "../../video-create/index.js";
import { TorrentAdd } from "../../torrent-add/index.js";
import { VideoPlaylistCreate } from "../../video-playlist-create/index.js";

// Импортируем типы
import type { PopoverMenuItem } from "../../../components/overlay/popover_menu.js";
import type { Video } from "../index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Контекстное меню шапки списка трансляций.
 * @param event - Событие клика.
 * @param form - Экземпляр формы.
 * @returns Promise без значения.
 ***************************************************************************
 */
export async function menuHandler(event: Event, form: Video): Promise<void> {

    try {

        // Определение списка элементов меню
        const menuItems: PopoverMenuItem[] = [];

        // menu item
        let addCast: PopoverMenuItem = {
            text: t("forms.video.context_menu.create_cast"),
            iconName: "Plus",
            onClick: () => new BroadcastCreate()
        }

        // menu item
        let uploadVideo: PopoverMenuItem = {
            text: t("forms.video.context_menu.upload_video"),
            iconName: "Video",
            onClick: () => new VideoCreate()
        }

        // menu item
        let addTorrent: PopoverMenuItem = {
            text: t("forms.video.context_menu.add_torrent"),
            iconName: "Download",
            onClick: () => new TorrentAdd()
        }

        // menu item
        let createPlaylist: PopoverMenuItem = {
            text: t("forms.video.context_menu.create_playlist"),
            iconName: "List",
            onClick: () => new VideoPlaylistCreate()
        }

        // menu item
        let settings: PopoverMenuItem = {
            text: t("forms.video.context_menu.settings"),
            iconName: "Settings",
            onClick: () => new BroadcastsSettings()
        };

        // Проверяем на отображение: на странице автора — только настройки
        // плеера (создание живёт в разделе «Видео»); пункты выключенных
        // подразделов не показываем
        if (form.ownerId) {
            if (isVideoTabEnabled("broadcasts")) menuItems.push(settings);
        } else {
            if (isVideoTabEnabled("broadcasts")) menuItems.push(addCast);
            if (isVideoTabEnabled("video")) menuItems.push(uploadVideo);
            if (isVideoTabEnabled("torrents")) menuItems.push(addTorrent);
            if (isVideoTabEnabled("playlists")) menuItems.push(createPlaylist);
            if (isVideoTabEnabled("broadcasts")) menuItems.push(settings);
        }

        // Без пунктов меню открывать нечего
        if (menuItems.length === 0) return;

        // Отменяем стандартное контекстное меню браузера
        event.preventDefault();

        // Создание и открытие контекстного меню
        const contextMenu = new Overlay(createPopoverMenu(menuItems), {
            type: "popover",
            targetNode: form.tpl?.querySelector<HTMLElement>(":scope >.header [action-menu]"),
            targetNodeDirection: "bottom"
        });

        // Открываем меню
        contextMenu.open();

    } catch (error) {
        Logger.error(error);
    }

}
