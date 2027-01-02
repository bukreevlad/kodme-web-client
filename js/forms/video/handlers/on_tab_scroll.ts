// Импортируем config
import { BROADCASTS_SCROLL_THROTTLE_MS, BROADCASTS_LOAD_AHEAD_PX } from "../../../config/constants.js";

// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { throttle } from "../../../utils/helpers/throttle.js";

// Импортируем functions
import { getPlaylists } from "../functions/get_playlists.js";
import { getTorrents } from "../functions/get_torrents.js";
import { getVideoItems } from "../functions/get_video_items.js";

// Импортируем типы
import type { OverlayScrollbars } from "overlayscrollbars";
import type { TabPaginationState } from "../types.js";
import type { Video } from "../index.js";

/**
 * Ссылки на узлы и состояние одной вкладки (для фабрики обработчика скролла).
 */
interface TabScrollTargets {

    /** Узел списка вкладки. */
    list: () => HTMLElement | null;

    /** Состояние пагинации вкладки. */
    state: () => TabPaginationState;

    /** Загрузка страницы вкладки. */
    load: (direction: "prev" | "next") => void;

    /** Контекст лога ошибки. */
    context: string;

}

/**
 * ***************************************************************************
 * Приватное: обработчик скролла панели вкладки с догрузкой страниц.
 *
 * Общая механика обработчика трансляций (см. on_casts_scroll.ts): троттлинг
 * тиков прокрутки, проверка только краёв списка (верх — новые, низ — старые),
 * защита от параллельных запросов — внутри загрузчика.
 * @param form - Экземпляр формы.
 * @param scrollInstance - Экземпляр OverlayScrollbars панели.
 * @param targets - Узлы и загрузчик вкладки.
 * @returns Функция отписки либо null, если подписываться не на что.
 * ***************************************************************************
 */
function makeTabScrollHandler(
    form: Video,
    scrollInstance: OverlayScrollbars | null,
    targets: TabScrollTargets
): (() => void) | null {

    // Без формы или скроллбара подписываться не на что
    if (!form || !scrollInstance) return null;

    const checkEdges = () => {

        try {

            const viewport = scrollInstance.elements?.()?.viewport;
            const items = targets.list()?.children;
            if (!viewport || !items?.length) return;

            // Первая страница не загружена — курсоров в сторе нет
            if (!targets.state().isFirstLoaded) return;

            // Раскладку viewport читаем один раз на весь проход
            const viewportRect = viewport.getBoundingClientRect();

            // Верх списка: первый элемент у верхней границы — пора грузить
            // новые записи (next)
            const first = items[0];
            if (!first) return;
            const firstRect = first.getBoundingClientRect();
            if (firstRect.bottom >= viewportRect.top - BROADCASTS_LOAD_AHEAD_PX) {
                targets.load("next");
            }

            // Низ списка: последний элемент подтягивается к нижней границе —
            // пора грузить старые записи (prev)
            const last = items[items.length - 1];
            if (!last) return;
            const lastRect = last.getBoundingClientRect();
            if (lastRect.top <= viewportRect.bottom + BROADCASTS_LOAD_AHEAD_PX) {
                targets.load("prev");
            }

        } catch (error) {

            // Фоновая проверка: тост здесь был бы шумом — пользователь ничего
            // не нажимал, скролл просто не догрузит страницу
            Logger.debug(targets.context, error);

        }

    };

    // leading — проверяем сразу на первом тике; trailing — дослаём последний
    // вызов после паузы, чтобы догрузка не потерялась в конце прокрутки
    const throttled = throttle(checkEdges, BROADCASTS_SCROLL_THROTTLE_MS, {
        leading: true,
        trailing: true
    });

    scrollInstance.on("scroll", throttled);

    // Отписка снимает и слушатель, и таймер троттлинга: иначе после закрытия
    // формы отложенный вызов «выстрелил» бы по уже удалённому DOM
    return () => {
        try {
            scrollInstance.off("scroll", throttled);
        } catch (error) {
            Logger.debug(`${targets.context}::off`, error);
        }
        throttled.cancel();
    };

}

/**
 * ***************************************************************************
 * Подписка на скролл панели «Видео» с догрузкой страниц.
 * @param form - Экземпляр формы.
 * @param scrollInstance - Экземпляр OverlayScrollbars панели.
 * @returns Функция отписки либо null.
 * ***************************************************************************
 */
export function onVideosScrollHandler(
    form: Video,
    scrollInstance: OverlayScrollbars | null
): (() => void) | null {

    return makeTabScrollHandler(form, scrollInstance, {
        list: () => form.videoList,
        state: () => form.videosState,
        load: (direction) => { void getVideoItems(form, { direction }); },
        context: "[app][video][on-videos-scroll]:"
    });

}

/**
 * ***************************************************************************
 * Подписка на скролл панели «Плейлисты» с догрузкой страниц.
 * @param form - Экземпляр формы.
 * @param scrollInstance - Экземпляр OverlayScrollbars панели.
 * @returns Функция отписки либо null.
 * ***************************************************************************
 */
export function onPlaylistsScrollHandler(
    form: Video,
    scrollInstance: OverlayScrollbars | null
): (() => void) | null {

    return makeTabScrollHandler(form, scrollInstance, {
        list: () => form.playlistList,
        state: () => form.playlistsState,
        load: (direction) => { void getPlaylists(form, { direction }); },
        context: "[app][video][on-playlists-scroll]:"
    });

}

/**
 * ***************************************************************************
 * Подписка на скролл панели «Торренты» с догрузкой страниц.
 * @param form - Экземпляр формы.
 * @param scrollInstance - Экземпляр OverlayScrollbars панели.
 * @returns Функция отписки либо null.
 * ***************************************************************************
 */
export function onTorrentsScrollHandler(
    form: Video,
    scrollInstance: OverlayScrollbars | null
): (() => void) | null {

    return makeTabScrollHandler(form, scrollInstance, {
        list: () => form.torrentList,
        state: () => form.torrentsState,
        load: (direction) => { void getTorrents(form, { direction }); },
        context: "[app][video][on-torrents-scroll]:"
    });

}
