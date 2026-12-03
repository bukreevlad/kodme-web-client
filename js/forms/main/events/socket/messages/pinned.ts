// Импортируем utils
import { FormsRegistry } from "../../../../../core/managers/forms_registry.js";
import { Logger } from "../../../../../utils/logs/logger.js";

// Импортируем db
import { messagesTable } from "../../../db.js";

// Импортируем forms
import { Messages } from "../../../../messages/index.js";

// Импортируем типы
import { isRecord } from "../../../types.js";

/**
 * Нагрузка ws-события закрепления сообщения.
 */
interface MessagePinnedPayload {

    /** Id сообщения. */
    message_id: string;

    /** Id канала (для обновления открытой формы сообщений). */
    channel_id?: string;

    /** Кто закрепил. */
    pinned_by?: string | null;

    /** Момент закрепления (ISO). */
    pinned_at?: string | null;

}

/**
 * Значение — нагрузка закрепления сообщения.
 * @param value - Проверяемое значение.
 * @returns true, если значение похоже на нагрузку.
 */
function isMessagePinnedPayload(value: unknown): value is MessagePinnedPayload {

    return isRecord(value)
        && typeof value.message_id === "string";

}

/**
 * ***************************************************************************
 * Применяет событие закрепления сообщения к локальным хранилищам: запись
 * сообщения получает признак закрепления, автора и момент закрепления
 * (панель закреплённых и бейдж читают их отсюда).
 * @param data - Нагрузка события (id сообщения и данные закрепления).
 * @returns {void}
 * ***************************************************************************
 */
export async function applyMessagePinned(data: unknown): Promise<void> {
    Logger.debug("[app][feed]::message_pinned", data);

    try {

        // Нагрузка сокета типизирована как unknown: работаем только с известной структурой
        if (!isMessagePinnedPayload(data)) return;

        // Обновляем запись сообщения (ненайденная запись — no-op)
        await messagesTable().update(data.message_id, {
            is_pinned: true,
            pinned_at: typeof data.pinned_at === "string" ? data.pinned_at : null,
            pinned_by: typeof data.pinned_by === "string" ? data.pinned_by : null
        });

        // Открытая форма сообщений: строка получает бейдж закрепления,
        // панель закреплённых перечитывает список
        const form = data.channel_id ? FormsRegistry.getOwner<Messages>(`messages:${data.channel_id}`) : undefined;
        if (form) {
            form.store.update(data.message_id, {
                is_pinned: true,
                pinned_at: typeof data.pinned_at === "string" ? data.pinned_at : null,
                pinned_by: typeof data.pinned_by === "string" ? data.pinned_by : null
            });
            form.pinnedPanel?.refresh();
        }

    } catch (error) {
        Logger.error(error);
    }
}
