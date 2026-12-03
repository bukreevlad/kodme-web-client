// Импортируем utils
import { toastError } from "../../../../../utils/ui/toast_error.js";

// Импортируем core
import { FormsRegistry } from "../../../../../core/managers/forms_registry.js";

// Импортируем components
import { Toast } from "../../../../../components/toast.js";

// Импортируем requests
import { removeRequest } from "../../../requests/remove.js";

// Импортируем functions
import { openChat } from "../../../../group-topics/functions/open_chat.js";

// Импортируем типы
import type { Messages } from "../../../../messages/index.js";
import type { RemoveGroupTopic } from "../index.js";
import { t } from "../../../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * confirmHandler - подтверждение удаления темы: запрос, тост с числом
 * удалённых сообщений и закрытие слоёв темы при успехе; при отказе — тост
 * ошибки, диалог остаётся открытой для повторной попытки.
 * @param form - Диалог подтверждения удаления темы.
 * ***************************************************************************
 */
export async function confirmHandler(form: RemoveGroupTopic): Promise<void> {

    // Повторное нажатие во время запроса игнорируется
    if (form.isApplying) return;

    form.isApplying = true;
    form.confirmButton.setLoading(true);

    try {

        // Запрос
        const response = await removeRequest({ channel_id: form.channelId });

        // Toast: сервер возвращает число удалённых сообщений темы
        const removed = response.data.removed_messages;
        if (typeof removed === "number") {
            Toast.success(t("forms.group_topic_settings.toasts.success_remove_with_count", { count: removed }));
        } else {
            Toast.success(t("forms.group_topic_settings.toasts.success_remove"));
        }

        // Тема удалена — уведомляем вызывающий код
        form.callback?.(true);

        // Закрываем диалог и связанные с темой слои
        form.modal?.close();
        closeTopicLayers(form);

    } catch (error) {

        // Отказ сервера (нет доступа) и прочие ошибки — тост, диалог открыт
        toastError(error, {
            context: "[app][group-topic][remove]",
            codes: ["ACCESS_DENIED"],
            text: t("forms.group_topic_settings.toasts.access_denied")
        });

    } finally {
        form.isApplying = false;
        form.confirmButton.setLoading(false);
    }

}

/**
 * ***************************************************************************
 * closeTopicLayers - закрытие слоёв удалённой темы: чата темы, профиля и
 * формы настроек. Если чат темы был открыт — пользователь возвращается в
 * «Общий» чат группы.
 * @param form - Диалог подтверждения удаления темы.
 * ***************************************************************************
 */
function closeTopicLayers(form: RemoveGroupTopic): void {

    // Чат темы открыт — после удаления возвращаемся в «Общий» чат группы
    const wasTopicChatOpen = FormsRegistry.getOwner<Messages>(`messages:${form.channelId}`) != null;

    FormsRegistry.closeLayer(`messages:${form.channelId}`);
    FormsRegistry.closeLayer(`channel-profile:${form.channelId}`);
    FormsRegistry.closeLayer(`group-topic-settings:${form.channelId}`);

    if (wasTopicChatOpen && form.parentChannelId) openChat(form.parentChannelId);

}
