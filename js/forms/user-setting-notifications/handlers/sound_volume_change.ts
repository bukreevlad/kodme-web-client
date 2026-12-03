// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { NotifySettings } from "../../../utils/notifications/notify_settings.js";
import { NotifySound } from "../../../utils/notifications/notify_sound.js";

// Импортируем типы
import type { UserSettingNotifications } from "../index.js";

/**
 * ***************************************************************************
 * Смена громкости звука уведомлений: сохранение настройки и превью
 * звука выбранной громкостью.
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function soundVolumeChangeHandler(form: UserSettingNotifications): void {

    try {

        // Выбранная карточка громкости входит в шаблон
        const input = form.tpl?.querySelector<HTMLInputElement>(`:scope >.content [name="sound-volume"]:checked`);
        if (!input) return;

        // Значение карточки — проценты
        const volume = Number(input.value) / 100;
        if (!Number.isFinite(volume)) return;

        // Сохраняем настройку
        NotifySettings.update({ sound_volume: volume });

        // Превью выбранной громкости
        NotifySound.play();

    } catch (error) {
        Logger.error(error);
    }

}
