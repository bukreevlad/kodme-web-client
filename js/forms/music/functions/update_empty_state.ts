// Импортируем components
import { syncListState } from "../../../components/empty_state.js";

// Импортируем config формы
import type { MusicTabId } from "../config/tabs.js";

// Импортируем типы
import type { Music } from "../index.js";

/**
 * ***************************************************************************
 * Переключение пустого состояния списка вкладки.
 *
 * Тонкая обёртка над общим хелпером `syncListState`: логика «список ↔ пусто ↔
 * скелетон» живёт в модуле компонента `EmptyState`, форма только передаёт
 * свои узлы и данные первой загрузки. Пустота показывается только после
 * первой загрузки — иначе «нет записей» смешалось бы с «ещё не загрузилось».
 *
 * @param form - Экземпляр формы.
 * @param tab - Вкладка, чьё пустое состояние переключается.
 * ***************************************************************************
 */
export function updateEmptyState(form: Music, tab: MusicTabId): void {

    // Узлы и данные соответствующей вкладки
    if (tab === "playlists") {
        syncListState(
            { list: form.playlistList, empty: form.playlistEmpty },
            { loaded: form.playlistsState.isFirstLoaded === true, count: form.playlistStore.size }
        );
        return;
    }

    syncListState(
        { list: form.trackList, empty: form.trackEmpty },
        { loaded: form.tracksState.isFirstLoaded === true, count: form.trackStore.size }
    );

}
