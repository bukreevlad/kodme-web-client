// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { throttle } from "../../../utils/helpers/throttle.js";

// Импортируем functions
import { getLog } from "../functions/get_log.js";

// Импортируем типы
import type { OverlayScrollbars } from "overlayscrollbars";
import type { ChannelModerationLog } from "../index.js";

/**
 * ***************************************************************************
 * Троттлинг проверки догрузки при скролле журнала модерации (мс).
 * OverlayScrollbars шлёт scroll на каждый тик прокрутки — десятки раз
 * в секунду, поэтому проверка края идёт не чаще раза в этот интервал.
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
 * Подписка на скролл журнала модерации с догрузкой страниц.
 *
 * Журнал «свежие сверху, старые снизу», догрузка односторонняя: у НИЖНЕЙ
 * границы (последний элемент подтягивается к низу) — подгружаем СТАРЫЕ
 * записи (следующая страница, вставка в конец).
 *
 * 1. Троттлинг: OverlayScrollbars шлёт scroll на КАЖДЫЙ тик прокрутки —
 *    десятки раз в секунду, поэтому проверка не чаще раза в
 *    SCROLL_THROTTLE_MS.
 *
 * 2. Проверяется только последний элемент списка: «пора ли грузить»
 *    зависит только от него, а обход всех children с getBoundingClientRect
 *    дал бы N принудительных перерасчётов раскладки на событие.
 *
 * @param form - Экземпляр формы.
 * @param scrollInstance - Экземпляр OverlayScrollbars панели.
 * @returns Функция отписки либо null, если подписываться не на что.
 * ***************************************************************************
 */
export function onLogScrollHandler(
    form: ChannelModerationLog,
    scrollInstance: OverlayScrollbars | null
): (() => void) | null {

    // Без формы или скроллбара подписываться не на что
    if (!form || !scrollInstance) return null;

    const checkEdges = () => {

        try {

            const viewport = scrollInstance.elements?.()?.viewport;
            const items = form.list?.children;
            if (!viewport || !items?.length) return;

            // Первая страница не загружена — курсора в сторе нет:
            // запрос догрузки при пустом сторе вернул бы не ту страницу
            if (!form.isFirstLoaded) return;

            // Низ списка: последний элемент подтягивается к нижней границе —
            // пора догружать следующую страницу
            const viewportRect = viewport.getBoundingClientRect();
            const last = items[items.length - 1];
            if (!last) return;
            const lastRect = last.getBoundingClientRect();
            if (lastRect.top <= viewportRect.bottom + LOAD_AHEAD_PX) {
                getLog(form, { direction: "next" });
            }

        } catch (error) {

            // Фоновая проверка: тост здесь был бы шумом — пользователь ничего
            // не нажимал, скролл просто не догрузит страницу
            Logger.debug(`[app][channel-moderation-log][on-log-scroll]:`, error);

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
            Logger.debug(`[app][channel-moderation-log][on-log-scroll]::off`, error);
        }
        throttled.cancel();
    };

}
