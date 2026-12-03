// Импортируем сторонние пакеты
import type Hls from "hls.js";

// Импортируем utils
import { CacheManager } from "../cache_manager.js";
import * as StorageUrl from "../network/storage_url.js";

// Импортируем forms
import { MiniAudioPlayer } from "../../forms/audio-player-mini/index.js";

// Импортируем utils
import { getErrorName } from "../helpers/error_util.js";
import { Logger } from "../logs/logger.js";
import { LocalStorage } from "../local_storage.js";

/**
 * Трек плейлиста: вложение сообщения плюс отображаемые поля
 * (`author`, `title` добавляются при сборке плейлиста на форме).
 */
export interface AudioPlayerTrack {

    /**
     * Идентификатор документа (для сопоставления с активным треком).
     * У локальных (temp/pending) вложений id может отсутствовать — плеер
     * использует его только для сравнения, поэтому null здесь допустим.
     */
    id?: string | number | null;

    /** Токен доступа к файлу в storage. */
    token?: string;

    /** Локальный файл (ещё не загружен на сервер). */
    _file?: Blob | File;

    /** Отображаемое имя автора. */
    author?: string | undefined;

    /** Отображаемое название трека. */
    title?: string | undefined;

    /** Метаданные медиа (теги и флаги). */
    metadata?: {
        tags?: { artist?: string; title?: string };
        flags?: { is_audio_note?: boolean };
        /** LQIP-placeholder (data-URI размытого превью обложки). */
        placeholder?: string | null;
        [key: string]: unknown;
    };

    /** Прочие поля вложения. */
    [key: string]: unknown;

}

/**
 * Состояние плеера, рассылаемое подписчикам.
 */
export interface AudioPlayerState {

    /** Позиция воспроизведения (MM:SS). */
    currentTime: string;

    /** Длительность трека (MM:SS). */
    duration: string;

    /** Прогресс, 0..100. */
    progress: number;

    /** Идёт ли воспроизведение. */
    isPlaying: boolean;

    /** Идентификатор текущего трека либо null. */
    trackId: string | number | null;

}

/**
 * Подписчик обновлений плеера: при сбросе/закрытии payload приходит
 * частичным (без `duration` и остальных полей).
 */
export type AudioPlayerCallback = (state: Partial<AudioPlayerState>) => void;

/**
 * Настройки монтирования формы мини-плеера (`{ prepend, after, insertInto }`).
 */
export interface MiniAudioPlayerMountOptions {

    /** Вставить форму первым дочерним элементом контейнера. */
    prepend?: boolean;

    /** Вставить форму после контейнера. */
    after?: boolean;

    /** Куда вставить форму. */
    insertInto?: Element | null | undefined;

}

/**
 * ***************************************************************************
 * Глобальный менеджер аудиоплеера с поддержкой плейлистов и реактивной системой вещания.
 * Управляет только логикой и состоянием воспроизведения.
 * ***************************************************************************
 */
export class AudioPlayerManager {

    /** Единственный экземпляр менеджера (Singleton). */
    static instance: AudioPlayerManager | null = null;

    /**
     * ***************************************************************************
     * Создает экземпляр или возвращает существующий (Singleton).
     * ***************************************************************************
     */
    constructor() {

        // Основной аудио-элемент
        this.audio = new Audio();
        // HLS-ветка удаляется: поле оставлено на время вычистки
        this.hls = null;
        this.currentUrl = null;
        this.audioData = null; // Данные текущего трека

        // Логика плейлиста
        this.playlist = [];
        this.currentIndex = 0;

        // Состояние повтора и перемешивания
        this.isRepeatEnabled = false;
        this.isShuffleEnabled = false;

        // Таймер сна «до конца трека»: остановка после текущего трека
        this.isStopAfterTrackEnabled = false;

        // Реестр наблюдателей (Observers)
        this.viewObservers = new Map();

        // Ссылка на экземпляр формы мини-плеера (UI)
        this.miniPlayer = null;
        this.isAudioPlayerOpened = false;

        // Вспомогательные переменные управления
        this._playPromise = null;
        this._audioFade = null;
        this._isFading = false;
        this._fadeFrame = null;

        if (AudioPlayerManager.instance) {
            return AudioPlayerManager.instance;
        }

        this._bindAudioEvents();
        this._bindGlobalMediaEvents();

        AudioPlayerManager.instance = this;
    }

    /** Основной аудио-элемент. */
    audio: HTMLAudioElement;

    /** HLS-плеер (поле живёт до вычистки HLS-ветки, сейчас всегда null). */
    hls: Hls | null;

    /** URL текущего загруженного трека. */
    currentUrl: string | null;

    /** Данные текущего трека. */
    audioData: AudioPlayerTrack | null;

    /** Текущий плейлист. */
    playlist: AudioPlayerTrack[];

    /** Индекс текущего трека. */
    currentIndex: number;

    /** Включён ли повтор плейлиста. */
    isRepeatEnabled: boolean;

    /** Включено ли перемешивание. */
    isShuffleEnabled: boolean;

    /** Таймер сна: остановиться после текущего трека (см. utils/audio/sleep_timer). */
    isStopAfterTrackEnabled: boolean;

    /** Реестр подписчиков: id канала → множество коллбэков. */
    viewObservers: Map<string, Set<AudioPlayerCallback>>;

    /** Ссылка на экземпляр формы мини-плеера (UI). */
    miniPlayer: MiniAudioPlayer | null;

    /** Открыт ли глобальный аудиоплеер. */
    isAudioPlayerOpened: boolean;

    /** Текущий промис `audio.play()` (null — воспроизведение не запускалось). */
    _playPromise: Promise<void> | null;

    /** Второй элемент плавного перехода (null вне crossfade). */
    _audioFade: HTMLAudioElement | null;

    /** Идёт ли сейчас плавный переход. */
    _isFading: boolean;

    /** id RAF-цикла затухания (null — цикл не запущен). */
    _fadeFrame: number | null;

    /**
     * ***************************************************************************
     * Реактивная подписка на обновления плеера
     * @param {string} id - Идентификатор подписчика (id канала/сообщения).
     * @param {AudioPlayerCallback} callback - Коллбэк получения состояния.
     * ***************************************************************************
     */
    subscribe(id: string, callback: AudioPlayerCallback): void {
        // get() после set() не выводится компилятором — работаем с Set через локальную
        let observers = this.viewObservers.get(id);
        if (!observers) {
            observers = new Set();
            this.viewObservers.set(id, observers);
        }
        observers.add(callback);
        this._broadcast();
    }

    /**
     * ***************************************************************************
     * Отписка от обновлений
     * @param {string} id - Идентификатор подписчика (id канала/сообщения).
     * @param {AudioPlayerCallback} callback - Ранее подписанный коллбэк.
     * ***************************************************************************
     */
    unsubscribe(id: string, callback: AudioPlayerCallback): void {
        const callbacks = this.viewObservers.get(id);
        if (callbacks instanceof Set) {
            callbacks.delete(callback);
            if (callbacks.size === 0) {
                this.viewObservers.delete(id);
            }
        }
    }

    /**
     * ***************************************************************************
     * Рассылка состояния подписчикам (Broadcast)
     * @param {Partial<AudioPlayerState>|null} forcePayload - Готовый payload
     *        вместо расчётного состояния (сброс/закрытие плеера).
     * ***************************************************************************
     */
    _broadcast(forcePayload: Partial<AudioPlayerState> | null = null): void {

        const currentTime = this.audio.currentTime;
        const duration = this.audio.duration || 0;
        const progressPercent = duration ? (currentTime / duration) * 100 : 0;

        const payload = forcePayload || {
            currentTime: this._formatTime(currentTime),
            duration: this._formatTime(duration),
            progress: progressPercent,
            isPlaying: !this.audio.paused,
            trackId: this.audioData?.id || null
        };

        this.viewObservers.forEach((callbacks) => {
            if (callbacks instanceof Set) {
                callbacks.forEach(cb => {
                    if (typeof cb === "function") cb(payload);
                });
            }
        });

    }

    /**
     * ***************************************************************************
     * Привязка событий к аудио-движку
     * ***************************************************************************
     */
    _bindAudioEvents(): void {
        this.audio.ontimeupdate = () => {
            this._broadcast();
            // За несколько секунд до конца трека стартует плавный переход
            this._maybeStartCrossfade();
        };

        this.audio.onplay = () => {
            this._broadcast();
            window.dispatchEvent(new CustomEvent("[app][audio]::media-play", { detail: { type: "audio" } }));
        };

        this.audio.onpause = () => this._broadcast();
        this.audio.onended = () => {
            // Старый элемент замолчал в fade — переход завершает RAF-цикл
            if (this._isFading) return;

            // Таймер сна «до конца трека»: следующий трек не стартует,
            // слушатели узнают об остановке глобальным медиа-событием
            if (this.isStopAfterTrackEnabled) {
                this.isStopAfterTrackEnabled = false;
                this._broadcast();
                window.dispatchEvent(new CustomEvent("[app][audio]::sleep-stop"));
                return;
            }

            this.next();
        };

        // Битый трек (сеть, истёкший токен файла): не зависаем — переходим
        // к следующему; по ошибке не зацикливаем: обход по кругу и повтор
        // включаются только штатным onended
        this.audio.onerror = () => {
            if (this._isFading) return;
            Logger.error(`[app][AudioPlayerManager] Ошибка воспроизведения: ${this.currentUrl ?? ""}`);
            if (this.currentIndex < this.playlist.length - 1) {
                this.next();
            } else {
                this._broadcast();
            }
        };
    }

    /**
     * ***************************************************************************
     * Связка с внешними медиа-событиями (пауза при запуске видео)
     * ***************************************************************************
     */
    _bindGlobalMediaEvents(): void {
        window?.addEventListener("[app][audio]::media-play", (e) => {
            if (e.detail.type === "video") {
                this._cancelCrossfade();
                this.audio.pause();
            }
        });
    }

    /**
     * ***************************************************************************
     * Запуск воспроизведения
     * @param {AudioPlayerTrack|AudioPlayerTrack[]} source - Трек либо плейлист.
     * @param {HTMLElement|null} mountContainer - Контейнер монтирования мини-плеера.
     * @param {MiniAudioPlayerMountOptions} mountOptions - Настройки монтирования.
     * @param {number} startIndex - Индекс стартового трека (для плейлиста).
     * @returns {Promise<void>}
     * ***************************************************************************
     */
    async play(
        source: AudioPlayerTrack | AudioPlayerTrack[],
        mountContainer: HTMLElement | null = null,
        mountOptions: MiniAudioPlayerMountOptions = {},
        startIndex = 0
    ): Promise<void> {

        if (Array.isArray(source)) {
            this.playlist = source;
            this.currentIndex = startIndex;
        } else {
            this.playlist = [source];
            this.currentIndex = 0;
        }

        // Загружаем трек в плеер
        await this._loadTrack();

        // Управление жизненным циклом UI мини-плеера:
        // Если мини-плеера ещё нет — инициализируем его, иначе при необходимости перемонтируем
        if (!this.miniPlayer) {
            this.miniPlayer = new MiniAudioPlayer();
        } else if (mountContainer) {
            this.miniPlayer.remount(mountContainer, mountOptions);
        }

    }

    /**
     * ***************************************************************************
     * Загрузка ресурса и подготовка аудио-потока
     * ***************************************************************************
     */
    async _loadTrack(): Promise<void> {

        const track = this.playlist[this.currentIndex];
        if (!track) return;

        // Отправляем сигнал сброса предыдущего трека
        this._broadcast({
            trackId: null,
            isPlaying: false,
            progress: 0,
            currentTime: "00:00"
        });

        // Незавершённый плавный переход отменяется: грузится другая запись
        this._cancelCrossfade();

        this.audio.pause();

        if (this.hls) {
            this.hls.destroy();
            this.hls = null;
        }

        if (this.currentUrl && this.currentUrl.startsWith("blob:")) {
            URL.revokeObjectURL(this.currentUrl);
        }

        this.audioData = track;
        const fileData = track._file || track;

        try {
            this.currentUrl = this._buildTrackUrl(fileData);

            // Аудио без HLS-рендерингов (HLS-ветка удаляется)
            this.audio.src = this.currentUrl;

            this._playPromise = this.audio.play();
            await this._playPromise;
            this._playPromise = null;

        } catch (err) {
            this._playPromise = null;
            if (getErrorName(err) !== "AbortError") Logger.error("[app][AudioPlayerManager]:", err);
        }

    }

    /**
     * ***************************************************************************
     * Установка позиции воспроизведения (0-100%)
     * ***************************************************************************
     */
    seek(percent: string | number): void {
        // Перемотка во время fade — переход отменяется
        this._cancelCrossfade();

        if (!this.audio.duration || !isFinite(this.audio.duration)) return;
        // parseFloat приводит аргумент к строке сам — String() здесь только
        // для честной типизации (на вход приходят и проценты-числа)
        const p = parseFloat(String(percent));
        this.audio.currentTime = (p / 100) * this.audio.duration;
        this._broadcast();
    }

    /**
     * ***************************************************************************
     * Переключение состояния воспроизведения
     * ***************************************************************************
     */
    async toggle(): Promise<void> {
        try {
            // Пауза/продолжение во время fade — переход отменяется
            this._cancelCrossfade();

            if (this.audio.paused) {
                this._playPromise = this.audio.play();
                await this._playPromise;
                this._playPromise = null;
            } else {
                if (this._playPromise) await this._playPromise;
                this.audio.pause();
            }
        } catch (e) {
            this._playPromise = null;
        }
    }

    /**
     * ***************************************************************************
     * Пауза воспроизведения (позиция сохраняется — канон таймера сна).
     * @returns {Promise<void>}
     * ***************************************************************************
     */
    async pause(): Promise<void> {
        try {
            // Пауза во время fade — переход отменяется
            this._cancelCrossfade();
            if (this._playPromise) await this._playPromise;
            this.audio.pause();
        } catch (e) {
            this._playPromise = null;
        }
    }

    /**
     * ***************************************************************************
     * Переход к следующему треку
     * ***************************************************************************
     */
    next(): void {
        if (this.playlist.length === 0) return;

        if (this.currentIndex < this.playlist.length - 1) {
            this.currentIndex++;
            this._loadTrack();
        } else if (this.isRepeatEnabled) {
            this.currentIndex = 0;
            this._loadTrack();
        }
    }

    /**
     * ***************************************************************************
     * Переход к предыдущему треку
     * ***************************************************************************
     */
    prev(): void {
        if (this.playlist.length === 0) return;

        if (this.audio.currentTime > 3) {
            this.audio.currentTime = 0;
            this._broadcast();
            return;
        }

        if (this.currentIndex > 0) {
            this.currentIndex--;
        } else {
            this.currentIndex = this.playlist.length - 1;
        }
        this._loadTrack();
    }

    /**
     * ***************************************************************************
     * Полное закрытие и сброс состояния
     * ***************************************************************************
     */
    close(): void {

        if (this.hls) {
            this.hls.destroy();
            this.hls = null;
        }

        this._cancelCrossfade();

        this.audio.pause();
        this.audio.currentTime = 0;

        this._broadcast({
            trackId: null,
            isPlaying: false,
            progress: 0,
            currentTime: "00:00"
        });

        this.playlist = [];
        this.audioData = null;

        // Уничтожаем форму мини-плеера при закрытии
        if (this.miniPlayer) {
            this.miniPlayer.modal?.close();
            this.miniPlayer = null;
        }

    }

    /**
     * ***************************************************************************
     * Повтор песен
     * ***************************************************************************
     */
    toggleRepeat(): void {
        this.isRepeatEnabled = !this.isRepeatEnabled;
    }

    /**
     * ***************************************************************************
     * Смешивание треков
     * ***************************************************************************
     */
    shuffle(): void {
        if (this.playlist.length <= 1) return;

        const currentTrack = this.playlist[this.currentIndex];
        if (!currentTrack) return;
        const otherTracks = this.playlist.filter((_, idx) => idx !== this.currentIndex);

        for (let i = otherTracks.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const from = otherTracks[i];
            const to = otherTracks[j];
            if (from && to) {
                otherTracks[i] = to;
                otherTracks[j] = from;
            }
        }

        this.playlist = [currentTrack, ...otherTracks];
        this.currentIndex = 0;

        this._broadcast();
    }

    /**
     * ***************************************************************************
     * Формат времени
     * ***************************************************************************
     */
    _formatTime(s: number): string {
        if (isNaN(s) || s < 0) return "00:00";
        const min = Math.floor(s / 60);
        const sec = Math.floor(s % 60);
        return `${min.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
    }

    // ***************************************************************************
    // Плавная смена треков (crossfade)
    // ***************************************************************************

    /**
     * Настройки плавного перехода из настроек сессии.
     * @returns Флаг включения и нормализованная длительность (2–6 секунд).
     */
    _crossfadeSettings(): { enabled: boolean; duration: number } {

        const settings = LocalStorage.session?.settings.audio_player;
        const enabled = settings?.crossfade_enabled === true;

        let duration = Number(settings?.crossfade_duration);
        if (!Number.isFinite(duration)) duration = 3;
        duration = Math.min(6, Math.max(2, duration));

        return { enabled: enabled, duration: duration };

    }

    /**
     * Индекс трека, который будет играть следующим (без изменения состояния).
     * @returns Индекс либо null, если перехода не будет.
     */
    _peekNextIndex(): number | null {

        if (this.playlist.length === 0) return null;
        if (this.currentIndex < this.playlist.length - 1) return this.currentIndex + 1;
        if (this.isRepeatEnabled) return 0;
        return null;

    }

    /**
     * URL трека для элемента плеера: локальный файл либо storage с токеном.
     * @param source - Трек плейлиста либо готовый локальный файл.
     * @returns URL воспроизведения.
     */
    _buildTrackUrl(source: AudioPlayerTrack | Blob): string {

        // Локальный файл (ещё не загружен на сервер)
        if (source instanceof Blob) {
            return URL.createObjectURL(source);
        }

        const fileData = source._file || source;

        if (fileData instanceof File || fileData instanceof Blob) {
            return URL.createObjectURL(fileData);
        }

        return CacheManager.getMediaSrc({
            // id обязателен для медиа-трека: без него URL всё равно
            // не разрешится
            url: StorageUrl.forStorage(fileData.id ?? ""),
            file_token: fileData.token,
            type: fileData?.metadata?.flags?.is_audio_note === true ? "voice" : "audio"
        });

    }

    /**
     * Старт плавного перехода, если до конца трека осталось не больше
     * длительности перехода: следующий трек запускается на втором элементе
     * с нулевой громкости, RAF-цикл плавно меняет громкости местами.
     */
    _maybeStartCrossfade(): void {

        // Переход уже идёт либо плавность выключена в настройках
        if (this._isFading) return;

        // Таймер сна «до конца трека»: следующий трек не должен стартовать
        // заранее на втором элементе
        if (this.isStopAfterTrackEnabled) return;

        const { enabled, duration } = this._crossfadeSettings();
        if (!enabled) return;

        const audio = this.audio;
        if (!audio.duration || !isFinite(audio.duration)) return;

        // Fade влезает только в окно между остатком трека и длительностью
        const remaining = audio.duration - audio.currentTime;
        if (remaining <= 0.5 || remaining > duration) return;

        const nextIndex = this._peekNextIndex();
        if (nextIndex === null) return;

        this._startCrossfade(nextIndex, Math.min(duration, remaining));

    }

    /**
     * Запуск перехода: второй элемент получает следующий трек и тихо
     * нарастает, пока основной не затухнет.
     * @param nextIndex - Индекс следующего трека.
     * @param fadeSeconds - Фактическая длительность перехода.
     */
    _startCrossfade(nextIndex: number, fadeSeconds: number): void {

        const nextTrack = this.playlist[nextIndex];
        if (!nextTrack) return;

        const url = this._buildTrackUrl(nextTrack);
        if (!url) return;

        // Пока готовился URL, переход могли отменить
        if (this._isFading) return;

        this._isFading = true;

        // Всё, что может упасть после установки флага, откатывает fade:
        // иначе _isFading остался бы навсегда и плеер перестал бы
        // переключать треки
        try {

            // Второй элемент: следующий трек стартует с нулевой громкости
            const fadeEl = new Audio();
            fadeEl.volume = 0;
            fadeEl.src = url;
            this._audioFade = fadeEl;

            fadeEl.play().catch((error) => {
                // Отмена по AbortError — штатное прерывание; прочие сбои
                // (сеть, autoplay) гасят переход, чтобы не осталась тишина
                if (getErrorName(error) !== "AbortError") {
                    Logger.error("[app][AudioPlayerManager][crossfade]:", error);
                    this._cancelCrossfade();
                }
            });

            // Плавное перекрытие громкостей за fadeSeconds
            const oldEl = this.audio;
            const startedAt = performance.now();
            const totalMs = fadeSeconds * 1000;

            const step = (now: number): void => {

                // Переход отменили — выходим без завершения
                if (!this._isFading || this._audioFade !== fadeEl) return;

                // Кламп 0..1 обязателен: таймстемп RAF замеряется в начале
                // кадра и может быть меньше performance.now() — тогда t уходит
                // в минус, а volume вне [0;1] бросает IndexSizeError
                const t = Math.max(0, Math.min(1, (now - startedAt) / totalMs));
                fadeEl.volume = t;
                oldEl.volume = 1 - t;

                if (t >= 1) {
                    this._finishCrossfade(fadeEl, nextIndex, url);
                    return;
                }

                this._fadeFrame = requestAnimationFrame(step);

            };

            this._fadeFrame = requestAnimationFrame(step);

        } catch (error) {
            Logger.error("[app][AudioPlayerManager][crossfade]:", error);
            this._cancelCrossfade();
        }

    }

    /**
     * Завершение перехода: старый элемент гасится и отвязывается, входящий
     * трек становится основным (события перевешиваются на него).
     * @param fadeEl - Элемент с новым треком.
     * @param nextIndex - Индекс нового трека в плейлисте.
     * @param url - URL нового трека.
     */
    _finishCrossfade(fadeEl: HTMLAudioElement, nextIndex: number, url: string): void {

        this._fadeFrame = null;
        this._isFading = false;
        this._audioFade = null;

        // Старый элемент: стоп, громкость в норму, отвязка событий
        const oldEl = this.audio;
        oldEl.pause();
        oldEl.volume = 1;
        oldEl.onended = null;
        oldEl.ontimeupdate = null;
        oldEl.onplay = null;
        oldEl.onpause = null;

        // Локальный файл старого трека освобождается (blob больше не нужен)
        if (this.currentUrl && this.currentUrl.startsWith("blob:")) {
            URL.revokeObjectURL(this.currentUrl);
        }

        // Входящий трек становится основным
        this.audio = fadeEl;
        this.currentIndex = nextIndex;
        this.audioData = this.playlist[nextIndex] ?? null;
        this.currentUrl = url;

        // События и подписки — на новый элемент
        this._bindAudioEvents();
        this._broadcast();

    }

    /**
     * Отмена незавершённого перехода: второй элемент останавливается,
     * громкость основного элемента возвращается к единице.
     */
    _cancelCrossfade(): void {

        if (!this._isFading) return;

        this._isFading = false;

        if (this._fadeFrame !== null) {
            cancelAnimationFrame(this._fadeFrame);
            this._fadeFrame = null;
        }

        const fadeEl = this._audioFade;
        this._audioFade = null;

        if (fadeEl) {
            fadeEl.pause();
            fadeEl.onended = null;
            fadeEl.ontimeupdate = null;
            fadeEl.onplay = null;
            fadeEl.onpause = null;
            fadeEl.removeAttribute("src");
        }

        this.audio.volume = 1;

    }
}