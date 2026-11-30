// Импортируем components
import { Toast } from "../../components/toast.js";

// Импортируем utils
import { Logger } from "../logs/logger.js";
import { LocalStorage } from "../local_storage.js";
import { t } from "../i18n/index.js";

/**
 * ***************************************************************************
 * SleepTimer - таймер сна проигрывателя.
 *
 * Останавливает воспроизведение паузой (позиция сохраняется) через выбранное
 * число минут либо после текущего трека. Состояние живёт в настройках сессии
 * (`settings.audio_player.sleep_timer`): режим минут переживает перезагрузку —
 * restore() довооружает таймер на остаток времени.
 * ***************************************************************************
 */
export class SleepTimer {

    /** id активного setTimeout (null — таймер не вооружён). */
    static #timeoutId: number | null = null;

    /** Слушатель события остановки «до конца трека» установлен. */
    static #isListening = false;

    /**
     * ***************************************************************************
     * Запуск таймера на число минут (повторный запуск перевооружает).
     * @param {number} minutes - Через сколько минут остановить воспроизведение.
     * ***************************************************************************
     */
    static startMinutes(minutes: number): void {

        try {

            // Режимы взаимоисключающие: минуты отменяют «до конца трека»
            if (window.audioPlayer) window.audioPlayer.isStopAfterTrackEnabled = false;

            const until = Date.now() + minutes * 60000;
            SleepTimer.#save({ sleep_timer: minutes, sleep_timer_until: until });
            SleepTimer.#arm(until - Date.now());

        } catch (error) {
            Logger.error("[app][audio][sleep-timer]:", error);
        }

    }

    /**
     * ***************************************************************************
     * Запуск режима «до конца трека»: воспроизведение остановится, когда
     * текущий трек закончится (следующий не стартует).
     * ***************************************************************************
     */
    static startEndOfTrack(): void {

        try {

            // Режимы взаимоисключающие: «до конца трека» отменяет минуты
            SleepTimer.#disarm();
            SleepTimer.#save({ sleep_timer: "end_of_track", sleep_timer_until: null });

            // Плеер останавливается сам — флаг гасит автопереход и crossfade
            if (window.audioPlayer) window.audioPlayer.isStopAfterTrackEnabled = true;

        } catch (error) {
            Logger.error("[app][audio][sleep-timer]:", error);
        }

    }

    /**
     * ***************************************************************************
     * Снятие таймера сна: воспроизведение больше не остановится само.
     * ***************************************************************************
     */
    static cancel(): void {

        try {

            SleepTimer.#disarm();
            SleepTimer.#save({ sleep_timer: null, sleep_timer_until: null });

        } catch (error) {
            Logger.error("[app][audio][sleep-timer]:", error);
        }

    }

    /**
     * ***************************************************************************
     * Восстановление таймера при старте приложения: режим минут довооружается
     * на остаток времени (момент, прошедший при закрытом приложении,
     * снимает таймер), режим «до конца трека» заново ставит флаг плеера.
     * ***************************************************************************
     */
    static restore(): void {

        try {

            // Слушатель срабатывания «до конца трека» — один раз за сессию
            if (!SleepTimer.#isListening) {
                SleepTimer.#isListening = true;
                window.addEventListener("[app][audio]::sleep-stop", () => SleepTimer.#fire());
            }

            const settings = LocalStorage.session?.settings.audio_player;
            const mode = settings?.sleep_timer;
            if (mode === undefined || mode === null) return;

            // До конца трека — плеер останавливается сам по своему флагу
            if (mode === "end_of_track") {
                if (window.audioPlayer) window.audioPlayer.isStopAfterTrackEnabled = true;
                return;
            }

            const until = Number(settings?.sleep_timer_until);

            // Момент срабатывания прошёл, пока приложение было закрыто
            if (!Number.isFinite(until) || until <= Date.now()) {
                SleepTimer.#save({ sleep_timer: null, sleep_timer_until: null });
                return;
            }

            SleepTimer.#arm(until - Date.now());

        } catch (error) {
            Logger.error("[app][audio][sleep-timer]:", error);
        }

    }

    /**
     * ***************************************************************************
     * Вооружение setTimeout на остаток времени.
     * @param {number} remainingMs - Через сколько мс сработать.
     * ***************************************************************************
     */
    static #arm(remainingMs: number): void {

        SleepTimer.#disarm();
        SleepTimer.#timeoutId = window.setTimeout(() => {
            SleepTimer.#timeoutId = null;
            SleepTimer.#fire();
        }, remainingMs);

    }

    /**
     * ***************************************************************************
     * Снятие активного setTimeout и флага «до конца трека» у плеера.
     * ***************************************************************************
     */
    static #disarm(): void {

        if (SleepTimer.#timeoutId !== null) {
            clearTimeout(SleepTimer.#timeoutId);
            SleepTimer.#timeoutId = null;
        }

        if (window.audioPlayer) window.audioPlayer.isStopAfterTrackEnabled = false;

    }

    /**
     * ***************************************************************************
     * Срабатывание таймера: пауза с сохранением позиции, тост, сброс настройки.
     * ***************************************************************************
     */
    static #fire(): void {

        try {

            // Для режима «до конца трека» плеер уже остановлен — пауза no-op
            if (window.audioPlayer) void window.audioPlayer.pause();

            Toast.info(t("forms.audio_player_settings.sleep_timer_stopped"));

            SleepTimer.#timeoutId = null;
            SleepTimer.#save({ sleep_timer: null, sleep_timer_until: null });

        } catch (error) {
            Logger.error("[app][audio][sleep-timer]:", error);
        }

    }

    /**
     * ***************************************************************************
     * Сохранение полей таймера сна в настройки сессии.
     * @param {Object} values - Значения `sleep_timer` и `sleep_timer_until`.
     * ***************************************************************************
     */
    static #save(values: { sleep_timer: number | "end_of_track" | null; sleep_timer_until: number | null }): void {

        const session = LocalStorage.session;
        if (!session) return;

        // Секция могла отсутствовать в старых сессиях — создаём с дефолтами
        const current = session.settings.audio_player ?? { crossfade_enabled: false, crossfade_duration: 3 };
        session.settings.audio_player = { ...current, ...values };
        LocalStorage.updateSession(session);

    }

}
