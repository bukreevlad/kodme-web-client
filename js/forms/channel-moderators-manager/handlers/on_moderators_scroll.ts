// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { throttle } from "../../../utils/helpers/throttle.js";

// Импортируем functions
import { getModerators } from "../functions/get_moderators.js";

// Импортируем типы
import type { OverlayScrollbars } from "overlayscrollbars";
import type { ChannelModeratorsManager } from "../index.js";

/**
 * ***************************************************************************
 * Троттлинг проверки догрузки при скролле списка модераторов (мс).
 * OverlayScrollbars шлёт scroll на каждый тик прокрутки — десятки раз
 * в секунду, поэтому проверка краёв идёт не чаще раза в этот интервал.
 * ***************************************************************************
 */
const SCROLL_THROTTLE_MS = 150;

/**
 * ***************************************************************************
 * За сколько пикселей до края списка начинать догрузку (px).
 * ***************************************************************************
 */
const LOAD_AHEAD_PX = 250;

/**
 * ***************************************************************************
 * Подписка на скролл списка модераторов канала с догрузкой страниц.
 *
 * Список «старые сверху, новые снизу», поэтому направления зеркальны
 * трансляциям:
 * - у ВЕРХНЕЙ границы (первый элемент у боковой границы) — подгружаем
 *   СТАРЫЕ записи (prev, вставка в начало);
 * - у НИЖНЕЙ границы (последний элемент подтягивается к низу) —
 *   подгружаем НОВЫЕ записи (next, вставка в конец).
 *
 * 1. Троттлинг: OverlayScrollbars шлёт scroll на КАЖДЫЙ тик прокрутки —
 *    десятки раз в секунду, поэтому проверка не чаще раза в
 *    SCROLL_THROTTLE_MS.
 *
 * 2. Проверяются только края: «пора ли грузить» зависит только от первого
 *    и последнего элементов, а обход всех children с getBoundingClientRect
 *    дал бы N принудительных перерасчётов раскладки на событие.
 *
 * @param form - Экземпляр формы.
 * @param scrollInstance - Экземпляр OverlayScrollbars панели.
 * @returns Функция отписки либо null, если подписываться не на что.
 * ***************************************************************************
 */
export function onModeratorsScrollHandler(
    form: ChannelModeratorsManager,
    scrollInstance: OverlayScrollbars | null
): (() => void) | null {

    // Без формы или скроллбара подписываться не на что
    if (!form || !scrollInstance) return null;

    const checkEdges = () => {

        try {

            const viewport = scrollInstance.elements?.()?.viewport;
            const items = form.list?.children;
            if (!viewport || !items?.length) return;

            // Первая страница не загружена — курсоров в сторе нет:
            // запрос с direction при пустом сторе вернул бы не ту страницу
            if (!form.isFirstLoaded) return;

            // Раскладку viewport читаем один раз на весь проход
            const viewportRect = viewport.getBoundingClientRect();

            // Верх списка: первый элемент у верхней границы — пора грузить
            // старые записи (prev)
            const first = items[0];
            if (!first) return;
            const firstRect = first.getBoundingClientRect();
            if (firstRect.bottom >= viewportRect.top - LOAD_AHEAD_PX) {
                getModerators(form, { direction: "prev" });
            }

            // Низ списка: последний элемент подтягивается к нижней границе —
            // пора грузить новые записи (next)
            const last = items[items.length - 1];
            if (!last) return;
            const lastRect = last.getBoundingClientRect();
            if (lastRect.top <= viewportRect.bottom + LOAD_AHEAD_PX) {
                getModerators(form, { direction: "next" });
            }

        } catch (error) {

            // Фоновая проверка: тост здесь был бы шумом — пользователь ничего
            // не нажимал, скролл просто не догрузит страницу
            Logger.debug(`[app][channel-moderators-manager][on-moderators-scroll]:`, error);

        }

    };

    // leading — проверяем сразу на первом тике; trailing — дослаём последний
    // вызов после паузы, чтобы догрузка не потерялась в конце прокрутки
    const throttled = throttle(checkEdges, SCROLL_THROTTLE_MS, {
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
            Logger.debug(`[app][channel-moderators-manager][on-moderators-scroll]::off`, error);
        }
        throttled.cancel();
    };

}
