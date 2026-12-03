// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { toastError } from "../../../utils/ui/toast_error.js";

// Импортируем functions
import { updateEmptyState } from "./update_empty_state.js";
import { updateLoader } from "./update_loader.js";

// Импортируем requests
import { getLogRequest } from "../requests/get_log.js";

// Импортируем типы
import type { ChannelModerationLog } from "../index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Размер одной страницы журнала модерации.
 * Сервер по умолчанию отдаёт 50 и ограничивает limit диапазоном 1..100.
 * ***************************************************************************
 */
const LOG_PAGE_SIZE = 50;

/**
 * ***************************************************************************
 * Минимальный интервал между одинаковыми тостами ошибки списка (мс).
 *
 * Подгрузка по скроллу идёт без участия пользователя: без подавления
 * недоступный сервер давал бы тост на каждый тик прокрутки — экран
 * забивался бы одинаковыми сообщениями. Подавление по времени сохраняет
 * обратную связь, но не превращает её в спам.
 * ***************************************************************************
 */
const ERROR_TOAST_REPEAT_MS = 10000;

/**
 * Опции загрузки страницы журнала модерации.
 */
export interface GetLogOptions {

    /** Догрузка следующей страницы ["next"]; отсутствует — первая страница. */
    direction?: "next";

}

/**
 * ***************************************************************************
 * Загрузка страницы журнала модерации канала.
 *
 * Журнал «свежие сверху, старые снизу»: первая загрузка (без direction)
 * получает начало журнала, догрузка по скроллу — следующую страницу с
 * cursor_id = next_cursor предыдущего ответа. next_cursor === null — журнал
 * закончился, дальше не стучимся.
 *
 * Мягкая защита от последовательных запросов (без отмены запросов):
 * - флаг isLoading* на каждую операцию: пока страница не вернулась,
 *   повторные вызовы просто выходят (return);
 * - next_cursor === null — данных больше нет, не стучимся;
 * - ошибка сервера НЕ трогает next_cursor: сбой ≠ конец журнала.
 *
 * @param form - Экземпляр формы.
 * @param options - Опции (direction — догрузка, без него первая страница).
 * ***************************************************************************
 */
export async function getLog(form: ChannelModerationLog, options: GetLogOptions = {}): Promise<void> {

    // Направление: undefined — первая страница
    const direction = options?.direction;

    // Проверка процесса: страница уже грузится или журнал закончился
    if (direction === "next" && (form.isLoadingNext || form.nextCursor === null)) return;
    if (!direction && (form.isLoadingFirst || form.isFirstLoaded)) return;

    // Помечаем начало загрузки (снимается в finally)
    if (direction === "next") form.isLoadingNext = true;
    else form.isLoadingFirst = true;
    updateLoader(form);

    try {

        // Курсор догрузки — id последней записи предыдущей страницы
        const cursorId = direction === "next" ? form.nextCursor ?? undefined : undefined;

        // Запрос
        const response = await getLogRequest({
            channel_id: form.channelId,
            cursor_id: cursorId,
            limit: LOG_PAGE_SIZE
        });

        // Неожиданный ответ — не гасим догрузку, просто выходим
        const page = response.data;
        if (!page || !Array.isArray(page.entries)) return;

        // Пагинация: next_cursor — id последней записи страницы,
        // null — журнал закончился
        form.nextCursor = typeof page.next_cursor === "string" ? page.next_cursor : null;
        if (!direction) form.isFirstLoaded = true;

        // Проходим по массиву и добавляем в Store
        page.entries.forEach(item => {

            // Записи без id в Store не встанут — пропускаем
            if (!item?.id) return;

            // Проверка в Store: существующая запись обновляется, новая —
            // добавляется (append в конец — порядок страниц сервера)
            const isStore = form.store.get(item.id);
            if (isStore) {
                form.store.update(item.id, item);
            } else {
                form.store.add(item);
            }

        });

        // Показываем/прячем пустое состояние списка
        updateEmptyState(form);

    } catch (error) {

        // Первая страница не загрузилась — гасим скелетон: иначе он пульсировал
        // бы «вечно» (ошибку уже сообщает тост)
        if (!direction) form.skeleton?.classList.add("hidden");

        // Тост с троттлингом: фоновая догрузка не должна заливать экран
        toastErrorWithThrottle(form, error);

    } finally {

        // Флаги снимаем всегда: иначе после первой ошибки страницы
        // не догружались бы никогда
        if (direction === "next") form.isLoadingNext = false;
        else form.isLoadingFirst = false;
        updateLoader(form);

    }

}

/**
 * ***************************************************************************
 * Приватный: показ ошибки загрузки с троттлингом.
 * @param form - Экземпляр формы (хранит время последнего тоста).
 * @param error - Ошибка из catch (ответ status:false приходит уже как reject).
 * ***************************************************************************
 */
function toastErrorWithThrottle(form: ChannelModerationLog, error: unknown): void {

    try {

        // Не чаще ERROR_TOAST_REPEAT_MS на форму
        const now = Date.now();
        const lastToastAt = form.lastErrorToastAt || 0;
        if (now - lastToastAt < ERROR_TOAST_REPEAT_MS) return;
        form.lastErrorToastAt = now;

        // Показываем тост (коды ошибок разбирает сам toastError)
        toastError(error, {
            context: "[app][channel-moderation-log][get-log]",
            fallback: t("forms.channel_moderation_log.toasts.load_error")
        });

    } catch (toastError_) {
        Logger.error("[app][channel-moderation-log][get-log][toast]:", toastError_);
    }

}
