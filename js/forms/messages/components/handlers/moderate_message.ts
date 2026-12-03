// Импортируем utils
import { Logger } from "../../../../utils/logs/logger.js";
import { IndexedDB } from "../../../../utils/indexed_db.js";

// Импортируем functions
import { getSessionUserId } from "../../../main/functions/session_identity.js";

// Импортируем shared
import { ModerationActionDialog } from "../dialogs/moderation-action/index.js";

// Импортируем типы
import type { MessageRecord } from "../../types.js";
import type { MessageItem } from "../message.js";
import type { ModerationActionType } from "../requests/apply_actions.js";

/**
 * ***************************************************************************
 * moderateMessageHandler - объединённый диалог модерации сообщения: удаление
 * сообщения (для себя/для всех), чистка сообщений автора, бан и мут.
 * Состав блоков зависит от вида чата и прав пользователя; права проверяет
 * сервер, UI показывает доступное.
 * @param message - Родительское сообщение.
 * ***************************************************************************
 */
export async function moderateMessageHandler(message: MessageItem): Promise<void> {

    try {

        // Если не передано сообщение
        if (!message) return;

        // Устанавливаем параметры
        const sessionUserId = getSessionUserId();
        const channel = message.form.channel;

        // Канал формы обязателен для проверки прав — иначе проверять нечего
        if (!channel) return;

        // Вид чата управляет составом блоков диалога (см. ModerationActionDialog)
        const channelKind = message.data.channel_kind ?? channel.kind;

        // Права модерации: цель — автор сообщения; на своих сообщениях,
        // на сообщениях модераторов и создателя канала их не показываем
        const isModerationType = channel.kind !== "dialog" && channel.kind !== "favorite";
        const isChannelOwner = channel.owner_id === sessionUserId;
        const canClean = isModerationType && (isChannelOwner || (!!channel.is_moderator && !!channel.can_clean_messages));
        const canRestrict = isModerationType && (isChannelOwner || (!!channel.is_moderator && !!channel.can_restrict_members));

        // Цель не должна быть зрителем, модератором или создателем канала
        const moderationTargetAllowed = typeof message.data.author_id === "string" &&
            message.data.author_id !== sessionUserId &&
            message.data.author_id !== channel.owner_id &&
            !message.data.is_moderator;

        // Отображаем диалог
        new ModerationActionDialog({
            channelId: message.data.channel_id ?? message.form.channelId,
            messageId: message.data.id,
            userId: message.data.author_id ?? "",
            channelKind,
            canClean: canClean && moderationTargetAllowed && !message.data.is_pending && !message.data.is_temporary,
            canRestrict: canRestrict && moderationTargetAllowed && !message.data.author_is_blocked,
            insertInto: message.form.modal?.content ?? null,
            onApplied: async (applied) => await applyModerationLocally(message, applied)
        });

    } catch (error) {
        Logger.error(error);
    }

}

/**
 * ***************************************************************************
 * applyModerationLocally - локальное применение успешных действий: удаление
 * строки сообщения из хранилищ и отметки ограничений автора.
 * @param message - Родительское сообщение.
 * @param applied - Успешные типы действий.
 * ***************************************************************************
 */
async function applyModerationLocally(message: MessageItem, applied: ModerationActionType[]): Promise<void> {

    if (applied.includes("remove_message")) {

        // Прерываем задачу редактирования, если она грузит это сообщение
        const current = message.form.messageAbort;
        if (current && current.id === message.data.id) {
            current.controller.abort();
        }

        // Локальное удаление (строка очереди редактирования — вместе с сообщением)
        await IndexedDB.db?.table<MessageRecord, string>("messages").delete(message.data.id);
        await IndexedDB.db?.table<MessageRecord, string>("pending_messages").delete(message.data.id);
        message.form.store.remove(message.data.id);

    }

    // Отметки ограничений автора: пункт меню сменится на «Разблокировать»
    if (applied.includes("ban")) message.data.author_is_blocked = true;
    if (applied.includes("mute")) message.data.author_is_muted = true;

}
