// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { NotifySettings } from "../../../utils/notifications/notify_settings.js";
import { NotifyHaptic } from "../../../utils/notifications/notify_haptic.js";

// Импортируем типы
import type { UserSettingNotifications } from "../index.js";

/**
 * ***************************************************************************
 * Включение/выключение вибрации при входящих: сохранение настройки
 * и превью вибрации при включении.
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function vibrationChangeHandler(form: UserSettingNotifications): void {

    try {

        // Переключатель входит в шаблон
        const input = form.tpl?.querySelector<HTMLInputElement>(`:scope >.content [name="vibration"]`);
        if (!input) return;

        // Сохраняем настройку
        NotifySettings.update({ vibrate_enabled: input.checked });

        // Превью вибрации при включении
        if (input.checked) NotifyHaptic.vibrate();

    } catch (error) {
        Logger.error(error);
    }

}
