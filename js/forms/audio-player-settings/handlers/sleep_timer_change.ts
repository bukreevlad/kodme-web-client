// Импортируем utils
import { SleepTimer } from "../../../utils/audio/sleep_timer.js";
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем типы
import type { AudioPlayerSettings } from "../index.js";

/**
 * ***************************************************************************
 * Запуск/снятие таймера сна: выбранная карточка — минуты, «до конца трека»
 * либо «Выкл» (снятие); строка статуса перерисовывается сразу.
 * @param form - Экземпляр диалога настроек проигрывателя.
 * ***************************************************************************
 */
export function sleepTimerChangeHandler(form: AudioPlayerSettings): void {

    try {

        // Выбранная карточка таймера
        const input = form.tpl?.querySelector<HTMLInputElement>(`:scope >.content [name="sleep-timer"]:checked`);
        if (!input) return;

        if (input.value === "off") {
            SleepTimer.cancel();
        } else if (input.value === "end") {
            SleepTimer.startEndOfTrack();
        } else {
            const minutes = Number(input.value);
            if (!Number.isFinite(minutes) || minutes <= 0) return;
            SleepTimer.startMinutes(minutes);
        }

        // Статус активного таймера
        form._updateSleepStatus();

    } catch (error) {
        Logger.error(error);
    }

}
