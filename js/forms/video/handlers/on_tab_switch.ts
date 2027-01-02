// Загружаем functions
import { getCasts } from "../functions/get_casts.js";
import { getPlaylists } from "../functions/get_playlists.js";
import { getTorrents } from "../functions/get_torrents.js";
import { getVideoItems } from "../functions/get_video_items.js";

// Загружаем config формы
import type { VideoTabId } from "../config/tabs.js";

// Импортируем типы
import type { Video } from "../index.js";

/**
 * ***************************************************************************
 * Переключение вкладки формы: запоминает активную вкладку и лениво грузит
 * её список при первом открытии (списки не подгружаются повторно — их
 * догрузка идёт по скроллу, см. handlers/on_*.ts).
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
    if (tab === "casts" && !form.isFirstLoaded && !form.isLoadingFirst) {
        await getCasts(form);
    }

    if (tab === "videos" && !form.videosState.isFirstLoaded && !form.videosState.isLoadingFirst) {
        await getVideoItems(form);
    }

    if (tab === "playlists" && !form.playlistsState.isFirstLoaded && !form.playlistsState.isLoadingFirst) {
        await getPlaylists(form);
    }

    if (tab === "torrents" && !form.torrentsState.isFirstLoaded && !form.torrentsState.isLoadingFirst) {
        await getTorrents(form);
    }

}
