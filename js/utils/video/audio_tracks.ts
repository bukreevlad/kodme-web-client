/**
 * ***************************************************************************
 * Адаптер звуковых дорожек файла торрента под модель Video.js.
 *
 * Меню «Звук» у Video.js появляется только когда у медиаэлемента есть
 * `audioTracks` (см. attachAudioTracks в video_player), как меню «Качество»
 * с `videoRenditions`. Список приходит из ответа `[torrents-media]: get
 * stream` (поле `audio_tracks`: встроенные дорожки контейнера и внешние
 * аудиофайлы торрента); выбор пункта переключает AUDIO-дорожку hls.js через
 * колбэк, переданный в конструктор.
 *
 * Контракт, который ждёт Video.js:
 *   - `length` + итерация (`[...list]`);
 *   - у каждого: `id`, `label`, `language`, `enabled` (get/set);
 *   - события `addtrack`, `removetrack`, `change` (от EventTarget); выбор —
 *     установка `enabled: true` (у остальных дорожек снимается).
 * Список обновляется на месте (setTracks) с событием `addtrack`: так меню
 * появляется после фоновой пробы сервера без перезапуска воспроизведения.
 * ***************************************************************************
 */

/**
 * Дорожка звука для адаптера меню.
 */
export interface TorrentAudioTrackSource {
    /** Индекс звуковой дорожки в общем списке. */
    index: number;
    /** Название/метка дорожки (null — без названия). */
    title: string | null;
    /** Язык дорожки (метка ISO, null — без языка). */
    language: string | null;
}
/**
 * Параметры конструктора адаптера TorrentAudioTracks.
 */
export interface TorrentAudioTracksOptions {
    /** Дорожки звука из ответа сервера (встроенные, затем внешние). */
    tracks: TorrentAudioTrackSource[];
    /**
     * Выбор дорожки: переключение AUDIO-дорожки HLS.
     * @param index - Индекс звуковой дорожки в общем списке.
     * @returns void
     */
    onSelect: (index: number) => void;
    /** Индекс выбранной дорожки (по умолчанию первая). */
    selectedIndex?: number;
}

/**
 * Дорожка звука, которая отдаётся Video.js (контракт меню «Звук»).
 */
export class AudioTrackItem {
    /** Строковый ключ дорожки — по нему меню сопоставляет пункт со списком. */
    id: string;
    /** Метка дорожки в меню. */
    label: string;
    /** Язык дорожки (метка ISO, нет данных — без языка). */
    language?: string | undefined;
    /** Индекс звуковой дорожки в общем списке (им переключается hls.js). */
    index: number;
    /** Адаптер-владелец (через него уходит выбор дорожки). */
    private _owner: TorrentAudioTracks;
    /** Флаг выбранной дорожки (геттер для Video.js). */
    private _enabled: boolean;

    /**
     * ***************************************************************************
     * Конструктор: запоминает владельца и начальное состояние выбора.
     * @param owner - Адаптер-владелец.
     * @param id - Строковый ключ дорожки.
     * @param label - Метка дорожки в меню.
     * @param language - Язык дорожки (метка ISO).
     * @param index - Индекс звуковой дорожки в контейнере.
     * @param enabled - Выбрана ли дорожка.
     * ***************************************************************************
     */
    constructor(owner: TorrentAudioTracks, id: string, label: string, language: string | undefined, index: number, enabled: boolean) {
        this._owner = owner;
        this.id = id;
        this.label = label;
        this.language = language;
        this.index = index;
        this._enabled = enabled;
    }

    /**
     * ***************************************************************************
     * Выбрана ли дорожка (контракт Video.js читает свойство у пункта).
     * ***************************************************************************
     */
    get enabled(): boolean {
        return this._enabled;
    }

    /**
     * ***************************************************************************
     * Выбор дорожки: true переключает звук через адаптер, false — снимает
     * отметку (выбор другой дорожки снимает её сам).
     * @param value - Выбрана ли дорожка.
     * ***************************************************************************
     */
    set enabled(value: boolean) {
        if (value) this._owner.select(this);
        else this._enabled = false;
    }

    /**
     * ***************************************************************************
     * Приватное: отметка выбора без колбэка (выбор уводит адаптер select()).
     * @param value - Выбрана ли дорожка.
     * @returns void
     * ***************************************************************************
     */
    _markEnabled(value: boolean): void {
        this._enabled = value;
    }

}

/**
 * ***************************************************************************
 * TorrentAudioTracks - адаптер звуковых дорожек для меню Video.js.
 *
 * Повторяет контракт списка (см. VideojsAudioTracksAdapter), чтобы плеер
 * не различал источники. Выбор пункта переключает звуковую дорожку через
 * колбэк `onSelect`, переданный в конструктор.
 * ***************************************************************************
 */
export class TorrentAudioTracks extends EventTarget {
    /** Построенные дорожки (контрактные пункты меню). */
    private _items: AudioTrackItem[];
    /** Колбэк выбора дорожки. */
    private _onSelect: (index: number) => void;

    /**
     * ***************************************************************************
     * Конструктор: строит список дорожек и выделяет выбранную.
     * @param options - Параметры адаптера (см. TorrentAudioTracksOptions).
     * ***************************************************************************
     */
    constructor(options: TorrentAudioTracksOptions) {
        super();
        this._onSelect = options.onSelect;
        this._items = this._createItems(options.tracks, options.selectedIndex ?? 0);
    }

    /**
     * ***************************************************************************
     * Приватное: построить пункты меню по списку дорожек и отметить выбранную.
     * @param tracks - Дорожки звука из ответа сервера.
     * @param selectedIndex - Индекс выбранной дорожки в общем списке.
     * @returns Пункты меню в порядке дорожек.
     * ***************************************************************************
     */
    private _createItems(tracks: TorrentAudioTrackSource[], selectedIndex: number): AudioTrackItem[] {

        const selectedPosition = tracks.findIndex(track => track.index === selectedIndex);
        const markedPosition = selectedPosition >= 0
            ? selectedPosition
            : Math.min(Math.max(selectedIndex, 0), Math.max(tracks.length - 1, 0));

        return tracks.map((track, i) => new AudioTrackItem(
            this,
            String(i),
            track.title ?? track.language ?? `#${i + 1}`,
            track.language ?? undefined,
            track.index,
            i === markedPosition
        ));

    }

    /**
     * ***************************************************************************
     * Замена списка дорожек на месте (после push-события сервера): пункты
     * пересобираются, выбранная сохраняется, меню Video.js получает `addtrack`.
     * @param tracks - Новый список дорожек звука.
     * @param selectedIndex - Индекс выбранной дорожки в общем списке.
     * @returns void
     * ***************************************************************************
     */
    setTracks(tracks: TorrentAudioTrackSource[], selectedIndex = 0): void {

        this._items = this._createItems(tracks, selectedIndex);
        this.dispatchEvent(new Event("addtrack"));

    }

    /**
     * ***************************************************************************
     * Количество звуковых дорожек.
     * ***************************************************************************
     */
    get length(): number {
        return this._items.length;
    }

    /**
     * ***************************************************************************
     * Дорожка по индексу (контракт списка Video.js).
     * @param index - Индекс дорожки.
     * @returns Пункт списка либо null (индекс вне диапазона).
     * ***************************************************************************
     */
    item(index: number): AudioTrackItem | null {
        return this._items[index] ?? null;
    }

    /**
     * ***************************************************************************
     * Итерация по дорожкам: Video.js разворачивает список через spread.
     * @returns Итератор пунктов списка.
     * ***************************************************************************
     */
    [Symbol.iterator](): IterableIterator<AudioTrackItem> {
        return this._items[Symbol.iterator]();
    }

    /**
     * ***************************************************************************
     * Выбор дорожки: помечает её активной, снимает отметки с остальных и
     * уходит колбэком (переключение AUDIO-дорожки HLS).
     * @param item - Выбранная дорожка.
     * @returns void
     * ***************************************************************************
     */
    select(item: AudioTrackItem): void {

        for (const candidate of this._items) candidate._markEnabled(candidate === item);
        this.dispatchEvent(new Event("change"));
        this._onSelect(item.index);

    }

    /**
     * ***************************************************************************
     * Программно отметить дорожку выбранной (без вызова onSelect): нужно,
     * когда дорожка выбрана из дерева файлов, а не из меню.
     * @param index - Индекс звуковой дорожки в общем списке.
     * @returns void
     * ***************************************************************************
     */
    setSelectedIndex(index: number): void {

        const item = this._items.find(candidate => candidate.index === index)
            ?? this._items[index]
            ?? null;
        if (!item) return;
        for (const candidate of this._items) candidate._markEnabled(candidate === item);
        this.dispatchEvent(new Event("change"));

    }

}
