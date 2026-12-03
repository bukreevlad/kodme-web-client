// Импортируем utils
import { LocalStorage } from "../local_storage.js";
import type { SessionNotificationsSettings } from "../local_storage.js";

/**
 * Дефолты локальных уведомлений: применяются для старых сессий,
 * у которых секция `settings.notifications` ещё не записана.
 */
const NOTIFY_SETTINGS_DEFAULTS: SessionNotificationsSettings = {
    sound_enabled: true,
    sound_volume: 1,
    vibrate_enabled: true,
    title_blink_enabled: true
};

/**
 * Ограничение громкости звука уведомлений допустимым диапазоном.
 * @param value - Значение из настроек (может отсутствовать или быть битым).
 * @returns {number} - Громкость в диапазоне 0–1.
 */
function clampVolume(value: unknown): number {
    const volume = typeof value === "number" && Number.isFinite(value) ? value : 1;
    return Math.min(1, Math.max(0, volume));
}

/**
 * ***************************************************************************
 * Настройки локальных уведомлений: чтение и запись секции
 * `settings.notifications` текущей сессии. Старые сессии без секции
 * получают дефолты.
 * ***************************************************************************
 */
export class NotifySettings {

    /**
     * ***************************************************************************
     * Текущие настройки локальных уведомлений (нормализованные).
     * @returns {SessionNotificationsSettings} - Настройки уведомлений.
     * ***************************************************************************
     */
    static get(): SessionNotificationsSettings {

        const stored = LocalStorage.session?.settings.notifications;
        if (!stored) return { ...NOTIFY_SETTINGS_DEFAULTS };

        return {
            sound_enabled: stored.sound_enabled !== false,
            sound_volume: clampVolume(stored.sound_volume),
            vibrate_enabled: stored.vibrate_enabled !== false,
            title_blink_enabled: stored.title_blink_enabled !== false
        };

    }

    /**
     * ***************************************************************************
     * Сохранение изменений настроек локальных уведомлений в сессию.
     * @param patch - Изменяемые поля (частичное обновление секции).
     * @returns {boolean} - true, если настройки сохранены.
     * ***************************************************************************
     */
    static update(patch: Partial<SessionNotificationsSettings>): boolean {

        const session = LocalStorage.session;
        if (!session) return false;

        session.settings.notifications = { ...this.get(), ...patch };
        LocalStorage.updateSession(session);
        return true;

    }

}
