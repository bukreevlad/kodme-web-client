// Импортируем utils
import { Logger } from "../logs/logger.js";
import { NotifySettings } from "./notify_settings.js";

/** Аудиофайл звука входящего уведомления. */
const NOTIFY_SOUND_SRC = "audio/notify.mp3";

/** Громкость глобального плеера на время звука уведомления (0–1). */
const DUCK_VOLUME = 0.15;

/** Длительность плавного изменения громкости плеера, мс. */
const RAMP_MS = 200;

/** Шаг изменения громкости плеера, мс. */
const RAMP_STEP_MS = 50;

/**
 * ***************************************************************************
 * NotifySound - воспроизведение звука входящего уведомления.
 *
 * На время звука громкость глобального аудиоплеера плавно снижается
 * (ducking) и возвращается после окончания. Звук живёт на одном
 * аудиоэлементе: быстрый повторный запуск (например, превью громкости
 * в настройках) перезапускает его, приглушение и возврат выполняются
 * по одному разу на звук. Браузеры блокируют автовоспроизведение до
 * жеста пользователя — элемент разблокируется однократным
 * проигрыванием при первом взаимодействии.
 * ***************************************************************************
 */
export class NotifySound {

    /** Элемент звука уведомления (создаётся лениво). */
    private static _audio: HTMLAudioElement | null = null;

    /** Разблокирован ли элемент автовоспроизведением после жеста. */
    private static _unlocked = false;

    /** Идёт ли сейчас звук уведомления (приглушение плеера активно). */
    private static _sounding = false;

    /** Громкость плеера до приглушения. */
    private static _savedVolume = 1;

    /** Таймер плавного изменения громкости плеера (null — покой). */
    private static _rampTimer: number | null = null;

    /**
     * ***************************************************************************
     * Воспроизведение звука входящего уведомления с приглушением плеера.
     * @returns {void}
     * ***************************************************************************
     */
    static play(): void {

        try {

            // Настройка звука — по умолчанию включён
            const settings = NotifySettings.get();
            if (!settings.sound_enabled) return;

            const audio = this._ensureAudio();
            audio.volume = settings.sound_volume;
            audio.currentTime = 0;

            audio.play().then(() => {
                this._duck();
            }).catch((error: unknown) => {

                // Автовоспроизведение заблокировано: звук начнётся
                // после первого жеста пользователя
                Logger.debug("[app][notify-sound]: Автовоспроизведение недоступно, ждём жеста", error);
                this._bindUnlock();

            });

        } catch (error) {
            Logger.error(error);
        }

    }

    /**
     * ***************************************************************************
     * Элемент звука уведомления (создание при первом обращении).
     * @returns {HTMLAudioElement} - Аудиоэлемент звука.
     * ***************************************************************************
     */
    private static _ensureAudio(): HTMLAudioElement {

        if (!this._audio) {

            const audio = new Audio(NOTIFY_SOUND_SRC);
            audio.preload = "auto";

            // Приглушение плеера заканчивается вместе со звуком
            audio.addEventListener("ended", () => this._unduck());
            audio.addEventListener("error", () => this._unduck());

            this._audio = audio;

        }

        return this._audio;

    }

    /**
     * ***************************************************************************
     * Разблокировка автовоспроизведения при первом жесте пользователя:
     * однократное проигрывание снимает запрет браузера на будущие звуки.
     * @returns {void}
     * ***************************************************************************
     */
    private static _bindUnlock(): void {

        if (this._unlocked) return;

        /** Однократный запуск звука по жесту. */
        const unlock = () => {
            if (this._unlocked) return;
            this._unlocked = true;
            this.play();
        };

        window.addEventListener("pointerdown", unlock, { once: true });
        window.addEventListener("keydown", unlock, { once: true });

    }

    /**
     * ***************************************************************************
     * Плавное приглушение глобального аудиоплеера на время звука.
     * @returns {void}
     * ***************************************************************************
     */
    private static _duck(): void {

        // Повторный запуск того же звука — приглушение уже активно
        if (this._sounding) return;

        // Плеер играет фоном и живёт в глобальном окне; без него
        // приглушать нечего
        const audio = window.audioPlayer?.audio;
        if (!audio || audio.paused) return;

        this._sounding = true;

        // Громкость-базу берём только в покое: во время возврата от
        // предыдущего звука там промежуточное значение ramp'а
        if (this._rampTimer === null) this._savedVolume = audio.volume;

        this._rampVolume(audio.volume, DUCK_VOLUME);

    }

    /**
     * ***************************************************************************
     * Возврат громкости глобального аудиоплеера после звука.
     * @returns {void}
     * ***************************************************************************
     */
    private static _unduck(): void {

        if (!this._sounding) return;
        this._sounding = false;

        const audio = window.audioPlayer?.audio;
        if (audio) this._rampVolume(audio.volume, this._savedVolume);

    }

    /**
     * ***************************************************************************
     * Плавное изменение громкости текущего элемента глобального плеера.
     * @param from - Начальная громкость (0–1).
     * @param to - Конечная громкость (0–1).
     * @returns {void}
     * ***************************************************************************
     */
    private static _rampVolume(from: number, to: number): void {

        if (this._rampTimer !== null) window.clearInterval(this._rampTimer);

        const steps = Math.max(1, Math.round(RAMP_MS / RAMP_STEP_MS));
        let step = 0;

        const timer = window.setInterval(() => {

            step++;

            // Менеджер плеера может заменить элемент (crossfade) —
            // громкость всегда ставим текущему элементу
            const audio = window.audioPlayer?.audio;
            if (audio) {
                const t = Math.min(1, step / steps);
                audio.volume = Math.min(1, Math.max(0, from + (to - from) * t));
            }

            if (step >= steps) {
                window.clearInterval(timer);
                if (this._rampTimer === timer) this._rampTimer = null;
            }

        }, RAMP_STEP_MS);

        this._rampTimer = timer;

    }

}
