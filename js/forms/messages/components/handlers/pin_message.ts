// Импортируем utils
import { Logger } from "../../../../utils/logs/logger.js";
import { toastError } from "../../../../utils/ui/toast_error.js";
import { IndexedDB } from "../../../../utils/indexed_db.js";

// Импортируем components
import { Toast } from "../../../../components/toast.js";

// Импортируем functions
import { getSessionUserId } from "../../../main/functions/session_identity.js";

// Импортируем requests
import { pinMessageRequest } from "../requests/pin_message.js";

// Импортируем типы
import type { MessageHost } from "../types.js";
import type { MessageRecord } from "../../types.js";
import { t } from "../../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * pinMessageHandler - закрепление сообщения: запрос, обновление локальной
 * записи сообщения (бейдж строки и панель закреплённых) и тост результата.
 * @param message - Родительское сообщение.
 * @returns true, если сообщение закреплено.
 * ***************************************************************************
 */
export async function pinMessageHandler(message: MessageHost): Promise<boolean> {

    try {

        // Если не передано сообщение
        if (!message) return false;

        // Временное и недоставленное сообщение не закрепляется
        if (message.data.is_temporary || message.data.is_pending || message.data.is_error_sending) return false;

        try {

            // Запрос закрепления
            const response = await pinMessageRequest({ message_id: message.data.id });

            // Локальная запись получает признак закрепления: строка
            // перерисовывается событием стора, панель обновляем сами
            const pinnedAt = response.data.pinned_at ?? null;
            const pinnedBy = getSessionUserId();
            const changes: Partial<MessageRecord> = { is_pinned: true, pinned_at: pinnedAt, pinned_by: pinnedBy };
            message.form.store.update(message.data.id, changes);

            // Зеркалим признак в локальную БД (переживает перезагрузку чата)
            await IndexedDB.db?.table<MessageRecord, string>("messages").update(message.data.id, changes);

            // Панель закреплённых: локальное добавление без повторного запроса
            const record = message.form.store.get(message.data.id);
            if (record) message.form.pinnedPanel?.applyPinned(record);

            // Сообщение
            Toast.success(t("forms.messages.components.messages.toasts.pin_success"), { position: "bottom-center" });
            return true;

        } catch (error) {

            // PIN_LIMIT_EXCEEDED маппится в текст локали через api.errors
            toastError(error, { context: "[app][messages][pin]" });
            return false;

        }

    } catch (error) {
        Logger.error(error);
        return false;
    }

}
