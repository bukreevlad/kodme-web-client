// Импортируем config
import { isMusicTabEnabled } from "../../../config/modules.js";

// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем components
import { Overlay } from "../../../components/overlay/index.js";
import { createPopoverMenu } from "../../../components/overlay/popover_menu.js";

// Импортируем forms
import { MusicCreate } from "../../music-create/index.js";
import { MusicPlaylistCreate } from "../../music-playlist-create/index.js";
import { AudioPlayerSettings } from "../../audio-player-settings/index.js";

// Импортируем типы
import type { PopoverMenuItem } from "../../../components/overlay/popover_menu.js";
import type { Music } from "../index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Контекстное меню шапки раздела «Музыка»: загрузка трека и создание
 * плейлиста. На странице автора действия создания не показываются —
 * кнопка меню там скрыта (см. index.ts).
 * @param event - Событие клика.
 * @param form - Экземпляр формы.
 * @returns Promise без значения.
 ***************************************************************************
 */
export async function menuHandler(event: Event, form: Music): Promise<void> {

    try {

        // Определение списка элементов меню
        const menuItems: PopoverMenuItem[] = [];

        // menu item: загрузка трека
        const uploadTrack: PopoverMenuItem = {
            text: t("forms.music.context_menu.upload_track"),
            iconName: "Music",
            onClick: () => new MusicCreate()
        };

        // menu item: создание плейлиста
        const createPlaylist: PopoverMenuItem = {
            text: t("forms.music.context_menu.create_playlist"),
            iconName: "List",
            onClick: () => new MusicPlaylistCreate()
        };

        // menu item: настройки проигрывателя (плавность смены треков)
        const playerSettings: PopoverMenuItem = {
            text: t("forms.music.context_menu.player_settings"),
            iconName: "Settings",
            onClick: () => new AudioPlayerSettings()
        };

        menuItems.push(uploadTrack);

        // Плейлисты выключены флагом модуля — пункт не показываем
        if (isMusicTabEnabled("playlists")) menuItems.push(createPlaylist);

        menuItems.push(playerSettings);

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
