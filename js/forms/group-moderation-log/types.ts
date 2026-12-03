// Импортируем utils
import type { StoreItem } from "../../utils/store.js";

// Импортируем типы
import { isRecord } from "../main/types.js";

/**
 * Действие модерации в записи журнала.
 */
export type ModerationLogAction =
    | "ban"
    | "unban"
    | "mute"
    | "unmute"
    | "clean_user"
    | "remove_message"
    | "pin"
    | "unpin"
    | "edit_info"
    | "topic_create"
    | "topic_rename"
    | "topic_delete"
    | "apply_actions";

/**
 * Детали действия в payload записи журнала (id сообщения, момент окончания
 * мута, список изменённых полей, id запроса батча). Объявлено только то,
 * что читает форма.
 */
export interface ModerationLogPayload {

    /** Id сообщения (remove_message). */
    message_id?: string | undefined;

    /** Момент окончания мута (ISO); null либо отсутствие поля — навсегда. */
    until?: string | null | undefined;

    /** Список изменённых полей (edit_info). */
    fields?: string[] | undefined;

    /** Id запроса батча (apply_actions). */
    request_id?: string | undefined;

    /** Результаты действий батча (apply_actions) — форма читает только длину. */
    results?: unknown[] | undefined;

}

/**
 * Запись журнала модерации: кто, что сделал, с кем, когда и почему.
 * Полей объявлено ровно столько, сколько читает и пишет код.
 */
export interface ModerationLogEntry extends StoreItem {

    /** Id записи. */
    id: string;

    /** Действие модерации. */
    action: ModerationLogAction;

    /** Id автора действия. */
    actor_id?: string | undefined;

    /** Имя автора действия. */
    actor_name?: string | null | undefined;

    /** Id цели действия. */
    target_user_id?: string | null | undefined;

    /** Имя цели действия. */
    target_name?: string | null | undefined;

    /** Причина ограничения (если указана). */
    reason?: string | null | undefined;

    /** Детали действия. */
    payload?: ModerationLogPayload | null | undefined;

    /** Время действия (ISO). */
    created_at: string;

}

/**
 * Нагрузка — запись журнала: сверяем идентификатор (единственное
 * обязательное поле типа).
 * @param value - Проверяемое значение.
 * @returns true, если значение похоже на запись журнала.
 */
export function isModerationLogEntry(value: unknown): value is ModerationLogEntry {
    return isRecord(value) && typeof value.id === "string";
}
