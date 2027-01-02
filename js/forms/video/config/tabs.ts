// ***************************************************************************
// Вкладки формы «Видео»: идентификаторы панелей и подписи из локали.
// Добавление вкладки = запись здесь + панель в functions/template_markup.ts
// + ключ в locales/ru.json и locales/en.json.
// ***************************************************************************

// Импортируем типы модулей
import type { VideoTabFlag } from "../../../config/modules.js";

/**
 * Идентификатор вкладки формы «Видео» (он же data-target панели).
 */
export type VideoTabId = "casts" | "videos" | "playlists" | "torrents";

/**
 * Описание одной вкладки.
 */
export interface VideoTabConfig {

    /** Идентификатор вкладки (data-target панели и таба). */
    id: VideoTabId;

    /** Ключ подписи вкладки в локали. */
    localeKey: string;

    /** Флаг подраздела, по которому вкладка скрывается при выключенном модуле. */
    module: VideoTabFlag;

}

/**
 * Вкладки формы в порядке отображения.
 */
export const VIDEO_TABS: VideoTabConfig[] = [

    { id: "casts", localeKey: "forms.video.tabs.casts", module: "broadcasts" },
    { id: "videos", localeKey: "forms.video.tabs.videos", module: "video" },
    { id: "playlists", localeKey: "forms.video.tabs.playlists", module: "playlists" },
    { id: "torrents", localeKey: "forms.video.tabs.torrents", module: "torrents" }

];

/**
 * Все идентификаторы вкладок (для итераций по панелям).
 */
export const VIDEO_TAB_IDS: VideoTabId[] = VIDEO_TABS.map((tab) => tab.id);
