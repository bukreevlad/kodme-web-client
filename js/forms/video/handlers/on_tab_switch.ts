// Загружаем functions
import { getPlaylists } from "../functions/get_playlists.js";
import { getVideoItems } from "../functions/get_video_items.js";

// Загружаем config формы
import type { VideoTabId } from "../config/tabs.js";

// Импортируем типы
import type { Video } from "../index.js";

/**
 * ***************************************************************************
 * Переключение вкладки формы: запоминает активную вкладку и лениво грузит
 * её список при первом открытии (вкладка трансляций грузится при открытии
 * формы — см. index.ts).
 *
 * @param form - Экземпляр формы.
 * @param tab - Идентификатор вкладки (data-target).
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function onTabSwitchHandler(form: Video, tab: VideoTabId): Promise<void> {

    // Запоминаем активную вкладку (по её скроллу едет догрузка)
    form.activeTab = tab;

    // Ленивая первая загрузка вкладки
    if (tab === "videos" && !form.videosState.isFirstLoaded && !form.videosState.isLoadingFirst) {
        await getVideoItems(form);
    }

    if (tab === "playlists" && !form.playlistsState.isFirstLoaded && !form.playlistsState.isLoadingFirst) {
        await getPlaylists(form);
    }

}
