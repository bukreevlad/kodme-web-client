// Импортируем utils
import { readEventPoint } from "../../../utils/dom/read_event_point.js";
import { shareDocuments } from "../../../utils/messages/share_documents.js";

// Импортируем components
import { Overlay } from "../../../components/overlay/index.js";
import { createPopoverMenu } from "../../../components/overlay/popover_menu.js";

// Импортируем типы
import type { PopoverMenuItem } from "../../../components/overlay/popover_menu.js";
import type { MusicPlaylistDetail } from "../index.js";
import type { MusicPlaylistItemRow } from "../types.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Открыть контекстное меню строки плейлиста: поделиться треком.
 * @param form - Экземпляр формы детали плейлиста.
 * @param current - Данные строки.
 * @param event - Событие мыши или касания (меню открывается в точке клика).
 * @returns void
 * ***************************************************************************
 */
export function openRowMenu(form: MusicPlaylistDetail, current: MusicPlaylistItemRow, event: Event): void {

    // menu item: поделиться треком — сообщением с вложением в каналы
    const share: PopoverMenuItem = {
        text: t("forms.music.context_menu.share"),
        iconName: "share",
        onClick: () => shareDocuments(form.content, current.track.file?.id ? [current.track.file.id] : [], {
            success: t("forms.music.toasts.share_success"),
            not_found: t("forms.music.toasts.share_document_not_found")
        })
    };

    // Координаты точки клика: меню открывается в месте вызова
    const point = readEventPoint(event);
    const x = point?.x ?? 0;
    const y = point?.y ?? 0;

    // Создание и открытие контекстного меню на строке
    const contextMenu = new Overlay(createPopoverMenu([share]), {
        type: "popover",
        x: x,
        y: y
    });

    // Открываем меню
    contextMenu.open();

}
