// Импортируем utils
import type { StoreAddOptions, StoreItem } from "../../utils/store.js";

// Импортируем типы
import type { Answer } from "../../types/domain.js";

/**
 * Направление пагинации списка тем оформления.
 */
export type ThemePaginationDirection = "prev" | "next";

/**
 * ***************************************************************************
 * ThemeListItem - тема в хранилище списка формы тем.
 *
 * Поля — только те, что реально читает форма: карточка с превью (цвета),
 * строка подписи (название, автор) и владелец темы (кнопка «Редактировать»).
 ***************************************************************************
 */
export interface ThemeListItem extends StoreItem {

    /** Id темы (UUID v7). */
    id: string;

    /** Название темы. */
    name: string;

    /** Цвета темы (карта «имя CSS-переменной → hex-цвет»). */
    colors: Record<string, string>;

    /** Id автора темы. */
    author_id: string;

    /** Имя автора (имя + фамилия, склеенные сервером; null без профиля). */
    author_name: string | null;

}

/**
 * Опции добавления элемента темы в стор: стор прокидывает options события
 * `item::added` как есть — direction читает вставка строки в список
 * (см. events/store/item_added.ts).
 */
export interface ThemeAddOptions extends StoreAddOptions {

    /** Направление вставки: "prev" — в начало списка, иначе — в конец. */
    direction?: ThemePaginationDirection | undefined;

}

/**
 * ***************************************************************************
 * Ответ сервера "[theme]: get themes": страница списка тем плюс признак
 * продолжения в запрошенном направлении (has_more добавлен поверх Answer).
 ***************************************************************************
 */
export interface ThemePage extends Answer<ThemeListItem[]> {

    /** Есть ли записи в запрошенном направлении. */
    has_more?: boolean;

}

/**
 * ***************************************************************************
 * Guard: похож ли payload события стора на элемент темы.
 * @param payload - Полезная нагрузка события стора.
 * @returns Да, если это элемент с UUID-идентификатором.
 ***************************************************************************
 */
export function isThemeItem(payload: unknown): payload is ThemeListItem {
    return typeof payload === "object" &&
        payload !== null &&
        "id" in payload &&
        typeof payload.id === "string";
}
