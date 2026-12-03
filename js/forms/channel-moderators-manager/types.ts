// Импортируем utils
import type { StoreAddOptions, StoreItem } from "../../utils/store.js";

// Импортируем типы
import { isRecord } from "../main/types.js";
import type { AvatarImageDocument } from "../../components/avatars.js";

/**
 * Модератор канала в списке менеджера (и ответ "[channel]: get moderator
 * settings" — форма объединяет данные участника и пользователя). Полей
 * объявлено ровно столько, сколько читает и пишет код.
 */
export interface ChannelModeratorRecord extends StoreItem {

    /** Id (у строки списка это id пользователя — ключ стора). */
    id: string;

    /** Id пользователя-модератора. */
    user_id: string;

    /** Отображаемое имя. */
    display_name?: string;

    /** Ссылка профиля (@username). */
    link?: string | null;

    /** Описание профиля. */
    bio?: string | null;

    /** Документ изображения аватара. */
    avatar?: AvatarImageDocument | null;

    /** Разрешено удалять сообщения. */
    can_deleted_message?: boolean;

    /** Разрешено чистить все сообщения пользователя. */
    can_clean_messages?: boolean;

    /** Разрешено блокировать участников. */
    can_restrict_members?: boolean;

    /** Разрешено приглашать пользователей. */
    can_invite_users?: boolean;

    /** Разрешено закреплять сообщения. */
    can_pin_messages?: boolean;

    /** Разрешено писать в канале с «Только администратор». */
    can_posting_messages?: boolean;

    /** Разрешено менять название, описание и аватар. */
    can_edit_info?: boolean;

    /** Разрешено управлять темами (у каналов тем нет — всегда false). */
    can_manage_topics?: boolean;

}

/**
 * Флаги доступа модератора: общие для добавления и сохранения настроек.
 * Тем у каналов нет — can_manage_topics всегда false.
 */
export interface ChannelModeratorFlags {

    /** Удалять сообщения. */
    can_deleted_message: boolean;

    /** Чистить все сообщения пользователя. */
    can_clean_messages: boolean;

    /** Блокировать участников. */
    can_restrict_members: boolean;

    /** Приглашать пользователей. */
    can_invite_users: boolean;

    /** Закреплять сообщения. */
    can_pin_messages: boolean;

    /** Писать в канале с «Только администратор». */
    can_posting_messages: boolean;

    /** Менять название, описание и аватар. */
    can_edit_info: boolean;

    /** Управлять темами (у каналов тем нет — всегда false). */
    can_manage_topics: boolean;

}

/**
 * Опции добавления модератора в стор: стор прокидывает options события
 * `item::added` как есть — direction читает вставка строки в список.
 */
export interface ChannelModeratorAddOptions extends StoreAddOptions {

    /** Направление вставки: "prev" — в начало списка, иначе — в конец. */
    direction?: "prev" | "next" | undefined;

}

/**
 * Нагрузка — запись модератора: сверяем идентификатор (единственное
 * обязательное поле типа).
 * @param value - Проверяемое значение.
 * @returns true, если значение похоже на запись модератора.
 */
export function isChannelModeratorRecord(value: unknown): value is ChannelModeratorRecord {
    return isRecord(value) && typeof value.id === "string";
}

/**
 * Опции добавления содержат направление вставки (в базовом типе опций поле
 * direction не объявлено).
 * @param options - Опции события item::added.
 * @returns true, если в опциях есть направление.
 */
export function hasDirection(options: StoreAddOptions | undefined): options is ChannelModeratorAddOptions {
    return typeof options === "object" && options !== null && "direction" in options;
}
