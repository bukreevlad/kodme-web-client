// Импортируем utils
import { PlatformBridge } from "../platform.bridge.js";
import { NotifySettings } from "./notify_settings.js";

/** Длительность вибрации входящего уведомления, мс. */
const VIBRATE_MS = 200;

/**
 * ***************************************************************************
 * NotifyHaptic - вибрация при входящих уведомлениях.
 *
 * На Android-обёртке вибрация идёт через нативный мост, в PWA — через
 * Vibration API. iOS и десктоп вибрацию не поддерживают: настройка
 * для них скрывается.
 * ***************************************************************************
 */
export class NotifyHaptic {

    /**
     * ***************************************************************************
     * Поддерживается ли вибрация на текущем устройстве.
     * @returns {boolean} - true, если вибрация доступна.
     * ***************************************************************************
     */
    static isSupported(): boolean {
        return PlatformBridge.isAndroid()
            || (typeof navigator.vibrate === "function" && !PlatformBridge.isIOS());
    }

    /**
     * ***************************************************************************
     * Вибрация входящего уведомления (с учётом настройки пользователя).
     * @returns {void}
     * ***************************************************************************
     */
    static vibrate(): void {

        if (!this.isSupported()) return;
        if (!NotifySettings.get().vibrate_enabled) return;

        if (PlatformBridge.isAndroid()) {
            PlatformBridge.vibrate(VIBRATE_MS);
        } else {
            navigator.vibrate(VIBRATE_MS);
        }

    }

}
