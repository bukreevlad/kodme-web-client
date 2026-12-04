// Импортируем config
import { isMusicTabEnabled } from "../../../config/modules.js";

// Импортируем utils
import { readEventPoint } from "../../../utils/dom/read_event_point.js";
import { shareDocuments } from "../../../utils/messages/share_documents.js";

// Импортируем components
import { Overlay } from "../../../components/overlay/index.js";
import { createPopoverMenu } from "../../../components/overlay/popover_menu.js";

// Импортируем forms
import { MusicTrackSettings } from "../../music-track-settings/index.js";
import { MusicPlaylistPicker } from "../../music-playlist-picker/index.js";

// Импортируем functions
import { openAuthor } from "../functions/open_author.js";
import { getSessionUserId } from "../../main/functions/session_identity.js";

// Импортируем типы
import type { PopoverMenuItem } from "../../../components/overlay/popover_menu.js";
import type { Music } from "../index.js";
import type { MusicTrack } from "../types.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Открыть контекстное меню строки трека: автор, добавление в плейлист,
 * поделиться, настройки трека.
 * @param form - Экземпляр формы «Музыка».
 * @param current - Данные трека.
 * @param event - Событие мыши или касания (меню открывается в точке клика).
 * @returns void
 * ***************************************************************************
 */
export function openTrackMenu(form: Music, current: MusicTrack, event: Event): void {

    // Над строкой идущей загрузки меню не открываем: настройки,
    // шаринг и плейлисты требуют сохранённую запись
    if (current.is_pending) return;

    // Определение списка элементов меню
    const menuItems: PopoverMenuItem[] = [];

    // menu item: переход на страницу автора трека
    const goToAuthor: PopoverMenuItem = {
        text: t("forms.music.context_menu.go_to_author"),
        iconName: "user",
        onClick: () => openAuthor(current.owner_id, current.created_display_name)
    };

    // menu item: добавление трека в музыкальный плейлист
    const addToPlaylist: PopoverMenuItem = {
        text: t("forms.music.context_menu.add_to_playlist"),
        iconName: "List",
        onClick: () => new MusicPlaylistPicker({ trackId: current.id, options: { insertInto: form.content } })
    };

    // menu item: поделиться треком — сообщением с вложением в каналы
    const share: PopoverMenuItem = {
        text: t("forms.music.context_menu.share"),
        iconName: "share",
        onClick: () => shareDocuments(form.content, current.file?.id ? [current.file.id] : [], {
            success: t("forms.music.toasts.share_success"),
            not_found: t("forms.music.toasts.share_document_not_found")
        })
    };

    // menu item: настройки трека
    const settings: PopoverMenuItem = {
        text: t("forms.music.context_menu.track_settings"),
        iconName: "Settings",
        onClick: () => new MusicTrackSettings({ trackId: current.id, options: { insertInto: form.content } })
    };

    menuItems.push(goToAuthor);

    // Плейлисты выключены флагом модуля — пункт не показываем
    if (isMusicTabEnabled("playlists")) menuItems.push(addToPlaylist);

    menuItems.push(share);

    // Настройки трека правит только автор записи — остальным
    // пункт не показываем (сервер всё равно откажет в доступе)
    if (current.owner_id === getSessionUserId()) menuItems.push(settings);

    // Координаты точки клика: меню открывается в месте вызова
    const point = readEventPoint(event);
    const x = point?.x ?? 0;
    const y = point?.y ?? 0;

    // Создание и открытие контекстного меню на строке
    const contextMenu = new Overlay(createPopoverMenu(menuItems), {
        type: "popover",
        x: x,
        y: y
    });

    // Открываем меню
    contextMenu.open();

}
