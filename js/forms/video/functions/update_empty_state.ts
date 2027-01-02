// Импортируем components
import { syncListState } from "../../../components/empty_state.js";

// Импортируем config формы
import type { VideoTabId } from "../config/tabs.js";

// Импортируем типы
import type { Video } from "../index.js";

/**
 * ***************************************************************************
 * Переключение пустого состояния списка активной вкладки.
 *
 * Тонкая обёртка над общим хелпером `syncListState`: логика «список ↔ пусто ↔
 * скелетон» живёт в модуле компонента `EmptyState`, форма только передаёт
 * свои узлы и данные первой загрузки. Пустота показывается только после
 * первой загрузки — иначе «нет записей» смешалось бы с «ещё не загрузилось».
 *
 * @param form - Экземпляр формы.
 * @param tab - Вкладка, чьё пустое состояние переключается (по умолчанию
 *   «Трансляции» — существующий вызов без аргумента работает как раньше).
 * ***************************************************************************
 */
export function updateEmptyState(form: Video, tab: VideoTabId = "casts"): void {

    // Узлы и данные соответствующей вкладки
    if (tab === "videos") {
        syncListState(
            { list: form.videoList, empty: form.videoEmpty },
            { loaded: form.videosState.isFirstLoaded === true, count: form.videoStore.size }
        );
        return;
    }

    if (tab === "playlists") {
        syncListState(
            { list: form.playlistList, empty: form.playlistEmpty },
            { loaded: form.playlistsState.isFirstLoaded === true, count: form.playlistStore.size }
        );
        return;
    }

    if (tab === "torrents") {
        syncListState(
            { list: form.torrentList, empty: form.torrentEmpty },
            { loaded: form.torrentsState.isFirstLoaded === true, count: form.torrentStore.size }
        );
        return;
    }

    syncListState(
        { list: form.list, empty: form.empty },
        { loaded: form.isFirstLoaded === true, count: form.store.size }
    );

}
