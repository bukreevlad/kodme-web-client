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
 * Нагрузка ws-события открепления сообщения.
 */
interface MessageUnpinnedPayload {

    /** Id сообщения. */
    message_id: string;

    /** Id канала (для обновления открытой формы сообщений). */
    channel_id?: string;

}

/**
 * Значение — нагрузка открепления сообщения.
 * @param value - Проверяемое значение.
 * @returns true, если значение похоже на нагрузку.
 */
function isMessageUnpinnedPayload(value: unknown): value is MessageUnpinnedPayload {

    return isRecord(value)
        && typeof value.message_id === "string";

}

/**
 * ***************************************************************************
 * Применяет событие открепления сообщения к локальным хранилищам: снимает
 * признак закрепления (в том числе при автооткреплении удаляемых сообщений —
 * событие приходит вместе с удалением).
 * @param data - Нагрузка события (id сообщения).
 * @returns {void}
 * ***************************************************************************
 */
export async function applyMessageUnpinned(data: unknown): Promise<void> {
    Logger.debug("[app][feed]::message_unpinned", data);

    try {

        // Нагрузка сокета типизирована как unknown: работаем только с известной структурой
        if (!isMessageUnpinnedPayload(data)) return;

        // Обновляем запись сообщения (ненайденная запись — no-op)
        await messagesTable().update(data.message_id, { is_pinned: false });

        // Открытая форма сообщений: строка теряет бейдж закрепления,
        // панель закреплённых перечитывает список
        const form = data.channel_id ? FormsRegistry.getOwner<Messages>(`messages:${data.channel_id}`) : undefined;
        if (form) {
            form.store.update(data.message_id, { is_pinned: false, pinned_at: null, pinned_by: null });
            form.pinnedPanel?.refresh();
        }

    } catch (error) {
        Logger.error(error);
    }
}
