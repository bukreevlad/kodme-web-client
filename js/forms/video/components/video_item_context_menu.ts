// Импортируем config
import { isVideoTabEnabled } from "../../../config/modules.js";

// Импортируем utils
import { readEventPoint } from "../../../utils/dom/read_event_point.js";
import { shareDocuments } from "../../../utils/messages/share_documents.js";

// Импортируем components
import { Overlay } from "../../../components/overlay/index.js";
import { createPopoverMenu } from "../../../components/overlay/popover_menu.js";

// Импортируем forms
import { VideoPlaylistPicker } from "../../video-playlist-picker/index.js";
import { VideoSettings } from "../../video-settings/index.js";

// Импортируем functions
import { openAuthor } from "../functions/open_author.js";
import { getSessionUserId } from "../../main/functions/session_identity.js";

// Импортируем типы
import type { PopoverMenuItem } from "../../../components/overlay/popover_menu.js";
import type { Video } from "../index.js";
import type { VideoItem } from "../types.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Открыть контекстное меню карточки видео: переход к автору, добавление
 * в плейлист, поделиться, настройки видео.
 * @param form - Экземпляр формы «Видео».
 * @param current - Данные видео.
 * @param event - Событие мыши или касания (меню открывается в точке клика).
 * @returns void
 * ***************************************************************************
 */
export function openCardMenu(form: Video, current: VideoItem, event: Event): void {

    // Над карточкой идущей загрузки меню не открываем: настройки
    // и шаринг требуют сохранённую запись
    if (current.is_pending) return;

    // Определение списка элементов меню
    const menuItems: PopoverMenuItem[] = [];

    // menu item: добавление видео в плейлист
    const addToPlaylist: PopoverMenuItem = {
        text: t("forms.video.context_menu.add_to_playlist"),
        iconName: "List",
        onClick: () => new VideoPlaylistPicker({ videoId: current.id, options: { insertInto: form.content } })
    };

    // menu item: поделиться видео — сообщением с вложением в каналы
    const share: PopoverMenuItem = {
        text: t("forms.video.context_menu.share"),
        iconName: "share",
        onClick: () => {
            const documentId = current.document_id ?? current.file?.id;
            shareDocuments(form.content, documentId ? [documentId] : [], {
                success: t("forms.video.toasts.share_success"),
                not_found: t("forms.video.toasts.share_document_not_found")
            });
        }
    };

    // menu item: настройки видео
    const settings: PopoverMenuItem = {
        text: t("forms.video.context_menu.video_settings"),
        iconName: "Settings",
        onClick: () => new VideoSettings({ videoId: current.id, options: { insertInto: form.content } })
    };

    // menu item: переход на страницу автора видео
    const goToAuthor: PopoverMenuItem = {
        text: t("forms.video.context_menu.go_to_author"),
        iconName: "user",
        onClick: () => openAuthor(current.owner_id, current.created_display_name)
    };

    menuItems.push(goToAuthor);

    // Плейлисты выключены флагом модуля — пункт не показываем
    if (isVideoTabEnabled("playlists")) menuItems.push(addToPlaylist);

    menuItems.push(share);

    // Настройки видео правит только автор записи — остальным
    // пункт не показываем (сервер всё равно откажет в доступе)
    if (current.owner_id === getSessionUserId()) menuItems.push(settings);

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
