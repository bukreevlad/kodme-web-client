// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { NotifySettings } from "../../../utils/notifications/notify_settings.js";
import { TabTitleNotifier } from "../../../utils/notifications/tab_title_notifier.js";

// Импортируем типы
import type { UserSettingNotifications } from "../index.js";

/**
 * ***************************************************************************
 * Включение/выключение мигания заголовка вкладки: сохранение настройки
 * и немедленный пересчёт заголовка.
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function titleBlinkChangeHandler(form: UserSettingNotifications): void {

    try {

        // Переключатель входит в шаблон
        const input = form.tpl?.querySelector<HTMLInputElement>(`:scope >.content [name="title-blink"]`);
        if (!input) return;

        // Сохраняем настройку
        NotifySettings.update({ title_blink_enabled: input.checked });

        // Применяем к текущему заголовку сразу
        TabTitleNotifier.refresh();

    } catch (error) {
        Logger.error(error);
    }

}
