/**
 * ***************************************************************************
 * МОДУЛИ СЕРВЕРА (клиент)
 *
 * Единственный источник «что включено на сервере» — секция `modules` в
 * настройках сервера. Клиент получает её один раз при авторизации
 * (POST /auth/check, поле `server_data.modules`) и держит только в памяти:
 * после перезагрузки страницы флаги приходят заново.
 *
 * По флагам клиент скрывает UI выключенных модулей: кнопки меню, вкладки
 * форм, пункты контекстных меню. Сервер в это время не регистрирует события
 * выключенных модулей — UI и транспорт всегда согласованы.
 *
 * Пока ответ не получен (старт в офлайне, старый сервер), все модули
 * считаются включенными: прятать UI без подтверждённого запрета нельзя.
 *
 * Правило: своя копия флагов на клиенте не хранится. Выключить модуль —
 * правка настроек сервера, без пересборки клиента.
 * ***************************************************************************
 */

/**
 * Является ли значение объектом-записью (не массив и не null):
 * guard для сетевых данных, пришедших как `unknown`.
 */
function isRecord(value: unknown): value is Record<string, unknown> {

    return typeof value === "object" && value !== null && !Array.isArray(value);

}

/**
 * Плоский флаг модуля (без разделов «Видео» и «Музыка»).
 */
export type ModuleFlag = Exclude<keyof ServerModules, "videos" | "music">;

/**
 * Подразделы раздела «Видео» — вкладки формы «Видео».
 */
export type VideoTabFlag = "broadcasts" | "video" | "playlists" | "torrents";

/**
 * Подразделы раздела «Музыка» — вкладки формы «Музыка».
 */
export type MusicTabFlag = "tracks" | "playlists";

/**
 * Флаги модулей — структура поля `modules` ответа /auth/check
 * (зеркалит секцию `modules` настроек сервера).
 */
export interface ServerModules {
    /** Раздел «Видео»: трансляции, библиотека видео и плейлистов. */
    videos: {
        /** Мастер-флаг раздела: кнопка «Видео» и вкладки подразделов. */
        enabled: boolean;
        /** Трансляции / Стримы: вкладка «Трансляции». */
        broadcasts: boolean;
        /** Библиотека видео: вкладка «Видео». */
        video: boolean;
        /** Видеоплейлисты: вкладка «Плейлисты». */
        playlists: boolean;
        /** Торренты: вкладка «Торренты» (только при явном флаге сервера). */
        torrents: boolean;
    };
    /** Раздел «Музыка»: библиотека треков и плейлистов. */
    music: {
        /** Мастер-флаг раздела: кнопка «Музыка» и вкладки подразделов. */
        enabled: boolean;
        /** Музыкальные плейлисты: вкладка «Плейлисты». */
        playlists: boolean;
    };
    /** Конференции / Встречи. */
    meets: boolean;
    /** Платформа ботов. */
    bots: boolean;
    /** P2P звонки. */
    calls: boolean;
    /** Публичные и приватные каналы. */
    channels: boolean;
    /** Групповые чаты. */
    groups: boolean;
    /** Личные диалоги. */
    dialogs: boolean;
    /** Кастомные темы оформления. */
    themes: boolean;
    /** Избранное / Личное облако. */
    cloud: boolean;
    /** Стикерпаки. */
    stickers: boolean;
    /** Комментарии к постам в сообществах. */
    comments: boolean;
    /** Секретные чаты (WebRTC P2P). */
    secret_chats: boolean;
    /** Секретные звонки (WebRTC P2P). */
    secret_calls: boolean;
}

// Флаги по умолчанию — всё включено: ответ авторизации ещё не принят либо
// в нём не было нужных полей — в этом состоянии UI ничего не скрывает
const DEFAULT_MODULES: ServerModules = {
    videos: { enabled: true, broadcasts: true, video: true, playlists: true, torrents: false },
    music: { enabled: true, playlists: true },
    meets: true,
    bots: true,
    calls: true,
    channels: true,
    groups: true,
    dialogs: true,
    themes: true,
    cloud: true,
    stickers: true,
    comments: true,
    secret_chats: true,
    secret_calls: true
};

// Текущие флаги модулей
let current: ServerModules = DEFAULT_MODULES;

/**
 * ***************************************************************************
 * Принять server_data ответа /auth/check: записать флаги модулей.
 *
 * Разбор пофлаговый: отсутствующий флаг либо флаг неверного типа считается
 * включенным — прятать UI без подтверждённого запрета нельзя.
 *
 * @param {unknown} serverData - Поле `server_data` ответа /auth/check (unknown,
 *   так как ответ приходит по сети).
 * @returns {boolean} - true, если флаги записаны.
 * ***************************************************************************
 */
export function applyServerModules(serverData: unknown): boolean {

    if (!isRecord(serverData)) return false;

    const raw = serverData.modules;
    if (!isRecord(raw)) return false;

    current = {
        videos: parseVideos(raw.videos),
        music: parseMusic(raw.music),
        meets: parseFlag(raw.meets),
        bots: parseFlag(raw.bots),
        calls: parseFlag(raw.calls),
        channels: parseFlag(raw.channels),
        groups: parseFlag(raw.groups),
        dialogs: parseFlag(raw.dialogs),
        themes: parseFlag(raw.themes),
        cloud: parseFlag(raw.cloud),
        stickers: parseFlag(raw.stickers),
        comments: parseFlag(raw.comments),
        secret_chats: parseFlag(raw.secret_chats),
        secret_calls: parseFlag(raw.secret_calls)
    };

    return true;

}

/**
 * ***************************************************************************
 * Текущие флаги модулей.
 * @returns {ServerModules} - Флаги модулей (по умолчанию — всё включено).
 * ***************************************************************************
 */
export function getModules(): ServerModules {
    return current;
}

/**
 * ***************************************************************************
 * Включен ли плоский модуль.
 * @param {ModuleFlag} flag - Имя флага модуля.
 * @returns {boolean} - true, если модуль включен.
 * ***************************************************************************
 */
export function isModuleEnabled(flag: ModuleFlag): boolean {
    return current[flag];
}

/**
 * ***************************************************************************
 * Видна ли кнопка «Видео»: раздел включен и доступен хотя бы один
 * подраздел — пустая форма не показывается.
 * @returns {boolean} - true, если кнопку нужно показать.
 * ***************************************************************************
 */
export function isVideosButtonVisible(): boolean {
    const videos = current.videos;
    return videos.enabled && (videos.broadcasts || videos.video || videos.playlists);
}

/**
 * ***************************************************************************
 * Видна ли кнопка «Музыка»: раздел включен, вкладка треков доступна всегда.
 * @returns {boolean} - true, если кнопку нужно показать.
 * ***************************************************************************
 */
export function isMusicButtonVisible(): boolean {
    return current.music.enabled;
}

/**
 * ***************************************************************************
 * Доступна ли вкладка формы «Видео»: подраздел включен вместе с разделом.
 * @param {VideoTabFlag} tab - Подраздел: broadcasts («Трансляции»),
 *   video («Видео»), playlists («Плейлисты») или torrents («Торренты»).
 * @returns {boolean} - true, если вкладку нужно показать.
 * ***************************************************************************
 */
export function isVideoTabEnabled(tab: VideoTabFlag): boolean {
    return current.videos.enabled && current.videos[tab];
}

/**
 * ***************************************************************************
 * Доступна ли вкладка формы «Музыка»: подраздел включен вместе с разделом.
 * @param {MusicTabFlag} tab - Подраздел: tracks («Треки») или
 *   playlists («Плейлисты»).
 * @returns {boolean} - true, если вкладку нужно показать.
 * ***************************************************************************
 */
export function isMusicTabEnabled(tab: MusicTabFlag): boolean {
    if (!current.music.enabled) return false;
    return tab === "tracks" ? true : current.music.playlists;
}

/**
 * ***************************************************************************
 * Взять булев флаг из пришедших данных.
 * @param {unknown} value - Значение из ответа.
 * @returns {boolean} - Значение либо true, если тип неверен (флаг считается
 *   включенным).
 * ***************************************************************************
 */
function parseFlag(value: unknown): boolean {
    return typeof value === "boolean" ? value : true;
}

/**
 * ***************************************************************************
 * Собрать флаги раздела «Видео» из пришедшего значения.
 * @param {unknown} raw - Значение `videos` из ответа (unknown, сетевые данные).
 * @returns {ServerModules["videos"]} - Флаги раздела; без записи — всё
 *   включено.
 * ***************************************************************************
 */
function parseVideos(raw: unknown): ServerModules["videos"] {

    if (!isRecord(raw)) return { enabled: true, broadcasts: true, video: true, playlists: true, torrents: false };

    return {
        enabled: parseFlag(raw.enabled),
        broadcasts: parseFlag(raw.broadcasts),
        video: parseFlag(raw.video),
        playlists: parseFlag(raw.playlists),
        // Торренты — новый модуль: без явного флага вкладка скрыта
        torrents: raw.torrents === undefined ? false : parseFlag(raw.torrents)
    };

}

/**
 * ***************************************************************************
 * Собрать флаги раздела «Музыка» из пришедшего значения.
 * @param {unknown} raw - Значение `music` из ответа (unknown, сетевые данные).
 * @returns {ServerModules["music"]} - Флаги раздела; без записи — всё
 *   включено.
 * ***************************************************************************
 */
function parseMusic(raw: unknown): ServerModules["music"] {

    if (!isRecord(raw)) return { enabled: true, playlists: true };

    return {
        enabled: parseFlag(raw.enabled),
        playlists: parseFlag(raw.playlists)
    };

}
