// Загружаем functions
import { getMusicPlaylists } from "../functions/get_playlists.js";
import { getTracks } from "../functions/get_tracks.js";

// Загружаем config формы
import type { MusicTabId } from "../config/tabs.js";

// Импортируем типы
import type { Music } from "../index.js";

/**
 * ***************************************************************************
 * Переключение вкладки раздела: запоминает активную вкладку и лениво грузит
 * её список при первом открытии (вкладка «Треки» грузится при открытии
 * формы — см. index.ts).
 *
 * @param form - Экземпляр формы.
 * @param tab - Идентификатор вкладки (data-target).
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function onTabSwitchHandler(form: Music, tab: MusicTabId): Promise<void> {

    // Запоминаем активную вкладку (по её скроллу едет догрузка)
    form.activeTab = tab;

    // Ленивая первая загрузка вкладки
    if (tab === "tracks" && !form.tracksState.isFirstLoaded && !form.tracksState.isLoadingFirst) {
        await getTracks(form);
    }

    if (tab === "playlists" && !form.playlistsState.isFirstLoaded && !form.playlistsState.isLoadingFirst) {
        await getMusicPlaylists(form);
    }

}
