// Импортируем utils
import { Logger } from "../../../../utils/logs/logger.js";
import { toastError } from "../../../../utils/ui/toast_error.js";
import { IndexedDB } from "../../../../utils/indexed_db.js";

// Импортируем components
import { Toast } from "../../../../components/toast.js";

// Импортируем requests
import { unpinMessageRequest } from "../requests/unpin_message.js";

// Импортируем типы
import type { MessageHost } from "../types.js";
import type { MessageRecord } from "../../types.js";
import { t } from "../../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * unpinMessageHandler - открепление сообщения: запрос, снятие признака
 * закрепления с локальной записи (бейдж строки и панель закреплённых)
 * и тост результата.
 * @param message - Родительское сообщение.
 * @returns true, если сообщение откреплено.
 * ***************************************************************************
 */
export async function unpinMessageHandler(message: MessageHost): Promise<boolean> {

    try {

        // Если не передано сообщение
        if (!message) return false;

        try {

            // Запрос открепления
            await unpinMessageRequest({ message_id: message.data.id });

            // Локальная запись теряет признак закрепления: строка
            // перерисовывается событием стора, панель обновляем сами
            const changes: Partial<MessageRecord> = { is_pinned: false, pinned_at: null, pinned_by: null };
            message.form.store.update(message.data.id, changes);

            // Зеркалим признак в локальную БД (переживает перезагрузку чата)
            await IndexedDB.db?.table<MessageRecord, string>("messages").update(message.data.id, changes);

            // Панель закреплённых: локальное удаление без повторного запроса
            message.form.pinnedPanel?.applyUnpinned(message.data.id);

            // Сообщение
            Toast.success(t("forms.messages.components.messages.toasts.unpin_success"), { position: "bottom-center" });
            return true;

        } catch (error) {
            toastError(error, { context: "[app][messages][unpin]" });
            return false;
        }

    } catch (error) {
        Logger.error(error);
        return false;
    }

}
