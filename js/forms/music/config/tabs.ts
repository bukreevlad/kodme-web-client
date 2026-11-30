// ***************************************************************************
// Вкладки раздела «Музыка»: идентификаторы панелей и подписи из локали.
// Добавление вкладки = запись здесь + панель в functions/template_markup.ts
// + ключ в locales/ru.json и locales/en.json.
// ***************************************************************************

/**
 * Идентификатор вкладки раздела «Музыка» (он же data-target панели).
 */
export type MusicTabId = "tracks" | "playlists";

/**
 * Описание одной вкладки.
 */
export interface MusicTabConfig {

    /** Идентификатор вкладки (data-target панели и таба). */
    id: MusicTabId;

    /** Ключ подписи вкладки в локали. */
    localeKey: string;

}

/**
 * Вкладки раздела в порядке отображения.
 */
export const MUSIC_TABS: MusicTabConfig[] = [

    { id: "tracks", localeKey: "forms.music.tabs.tracks" },
    { id: "playlists", localeKey: "forms.music.tabs.playlists" }

];

/**
 * Все идентификаторы вкладок (для итераций по панелям).
 */
export const MUSIC_TAB_IDS: MusicTabId[] = MUSIC_TABS.map((tab) => tab.id);
