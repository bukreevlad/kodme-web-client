// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { NotifySettings } from "../../../utils/notifications/notify_settings.js";
import { NotifySound } from "../../../utils/notifications/notify_sound.js";

// Импортируем типы
import type { UserSettingNotifications } from "../index.js";

/**
 * ***************************************************************************
 * Включение/выключение звука уведомлений: сохранение настройки,
 * показ секции громкости и превью звука при включении.
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function soundChangeHandler(form: UserSettingNotifications): void {

    try {

        // Переключатель входит в шаблон
        const input = form.tpl?.querySelector<HTMLInputElement>(`:scope >.content [name="sound"]`);
        if (!input) return;

        // Сохраняем настройку
        NotifySettings.update({ sound_enabled: input.checked });

        // Секция громкости видима только при включённом звуке
        const section = form.tpl?.querySelector<HTMLElement>(`:scope >.content [data-sound-volume]`);
        if (section) {
            section.classList.toggle("hidden", !input.checked);
            section.classList.toggle("flex", input.checked);
        }

        // Превью звука при включении
        if (input.checked) NotifySound.play();

    } catch (error) {
        Logger.error(error);
    }

}
