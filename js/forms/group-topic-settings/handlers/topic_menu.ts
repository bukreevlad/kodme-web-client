// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { readEventPoint } from "../../../utils/dom/read_event_point.js";

// Импортируем components
import { Overlay } from "../../../components/overlay/index.js";
import { createPopoverMenu } from "../../../components/overlay/popover_menu.js";

// Импортируем forms
import { GroupTopicSettings } from "../index.js";

// Импортируем dialogs
import { RemoveGroupTopic } from "../dialogs/remove/index.js";

// Импортируем типы
import type { PopoverMenuItem } from "../../../components/overlay/popover_menu.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * Цель контекстного меню темы (строка темы в списке тем или менеджере).
 */
export interface TopicMenuTarget {

    /** Id темы. */
    channelId: string;

    /** Название темы (показывается в предупреждении удаления). */
    topicName?: string | null;

    /** Id родительской группы. */
    parentChannelId?: string | null;

    /** Разрешено ли управление темой. */
    canManage: boolean;

}

/**
 * ***************************************************************************
 * topicContextMenuHandler - контекстное меню темы: «Переименовать» (форма
 * настроек темы) и «Удалить» (диалог с предупреждением о последствиях).
 * Пункты показываются только при праве управления темами.
 * @param event - Событие (мышь или тап: координаты читаем с учётом типа).
 * @param target - Данные темы.
 * ***************************************************************************
 */
export async function topicContextMenuHandler(event: Event, target: TopicMenuTarget): Promise<void> {

    try {

        // Без права управления темами меню пустое — не показываем
        if (!target.canManage) return;

        // Получение координат из события: в MouseEvent они в clientX/clientY,
        // а в touch-событиях — в changedTouches
        const point = readEventPoint(event);
        const x = point?.x ?? 0;
        const y = point?.y ?? 0;

        // Определение списка элементов меню
        const menuItems: PopoverMenuItem[] = [];

        // ================================

        // menu item
        const rename: PopoverMenuItem = {
            text: t("forms.group_topic_settings.context_menu.rename"),
            iconName: "pencil",
            onClick: () => new GroupTopicSettings({ channelId: target.channelId })
        };
        menuItems.push(rename);

        // ================================

        // menu item
        const remove: PopoverMenuItem = {
            text: t("forms.group_topic_settings.context_menu.remove"),
            iconName: "trash",
            cssClasses: ["text-[var(--color-red)]"],
            onClick: () => new RemoveGroupTopic({
                channelId: target.channelId,
                topicName: target.topicName ?? null,
                parentChannelId: target.parentChannelId ?? null
            })
        };
        menuItems.push(remove);

        // ================================

        // Открываем меню
        const contextMenu = new Overlay(createPopoverMenu(menuItems), {
            type: "popover",
            x: x,
            y: y
        });

        contextMenu.open();

    } catch (error) {
        Logger.error(error);
    }

}
