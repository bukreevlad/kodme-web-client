// Импортируем utils
import { readEventPoint } from "../../../utils/dom/read_event_point.js";

// Импортируем components
import { Overlay } from "../../../components/overlay/index.js";
import { createPopoverMenu } from "../../../components/overlay/popover_menu.js";

// Импортируем functions
import { openAuthor } from "../functions/open_author.js";

// Импортируем типы
import type { PopoverMenuItem } from "../../../components/overlay/popover_menu.js";
import type { MusicPlaylist } from "../types.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Открыть контекстное меню карточки музыкального плейлиста: переход
 * к автору.
 * @param current - Данные плейлиста.
 * @param event - Событие мыши или касания (меню открывается в точке клика).
 * @returns void
 * ***************************************************************************
 */
export function openCardMenu(current: MusicPlaylist, event: Event): void {

    // menu item: переход на страницу автора плейлиста
    const goToAuthor: PopoverMenuItem = {
        text: t("forms.music.context_menu.go_to_author"),
        iconName: "user",
        onClick: () => openAuthor(current.owner_id, current.created_display_name)
    };

    // Координаты точки клика: меню открывается в месте вызова
    const point = readEventPoint(event);
    const x = point?.x ?? 0;
    const y = point?.y ?? 0;

    // Создание и открытие контекстного меню на карточке
    const contextMenu = new Overlay(createPopoverMenu([goToAuthor]), {
        type: "popover",
        x: x,
        y: y
    });

    // Открываем меню
    contextMenu.open();

}
