// Импортируем utils
import { NotifySound } from "./notify_sound.js";
import { NotifyHaptic } from "./notify_haptic.js";
import { ElectronNotifications } from "../electron_notifications.js";

/**
 * ***************************************************************************
 * Оповещение о входящем сообщении при открытом приложении: звук и
 * вибрация по настройкам пользователя. Тумблер типа уведомлений
 * (кеш серверных настроек формы) общий с нативными уведомлениями.
 * @param {"messages" | "calls"} type - Тип уведомления.
 * @returns {void}
 * ***************************************************************************
 */
export function notifyIncoming(type: "messages" | "calls" = "messages"): void {

    if (!ElectronNotifications.isTypeEnabled(type)) return;

    NotifySound.play();
    NotifyHaptic.vibrate();

}
