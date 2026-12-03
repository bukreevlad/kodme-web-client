// Импортируем utils
import { Logger } from "../../../../utils/logs/logger.js";

// Импортируем core
import { FormsRegistry } from "../../../../core/managers/forms_registry.js";

// Импортируем functions
import { getSessionUserId } from "../../../main/functions/session_identity.js";

// Импортируем shared
import { ModerationActionDialog } from "../../../messages/components/dialogs/moderation-action/index.js";

// Импортируем типы
import type { ChannelMembers } from "../../index.js";
import type { MemberRecord } from "../../types.js";
import type { Messages } from "../../../messages/index.js";
import type { MessageRecord } from "../../../messages/types.js";
import type { ModerationActionType } from "../../../messages/components/requests/apply_actions.js";

/**
 * ***************************************************************************
 * moderateMemberHandler - общий диалог действий над участником: чистка
 * сообщений автора, бан и мут по доступным правам. Права — те же условия,
 * что у пунктов меню участника; итог применения обновляет список участников
 * и отметки ограничений автора в сообщениях.
 * @param form - Форма участников.
 * @param member - Участник, над которым выполняются действия.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function moderateMemberHandler(form: ChannelMembers, member: MemberRecord): Promise<void> {

    try {

        // Канал формы обязателен для проверки прав — иначе проверять нечего
        const channel = form.channel;
        if (!channel) return;

        // Права текущего пользователя (те же условия, что у пунктов меню)
        const sessionUserId = getSessionUserId();
        const isChannelOwner = channel.owner_id === sessionUserId;
        const canClean = isChannelOwner || (!!channel.is_moderator && !!channel.can_clean_messages);

        // Бан и мут уже заблокированного участника не предлагаются
        const canRestrict = !member.is_banned &&
            (isChannelOwner || (!!channel.is_moderator && !!channel.can_restrict_members));

        // Отображаем диалог (вид чата в режиме участника состав блоков не определяет)
        new ModerationActionDialog({
            target: "member",
            channelId: form.channelId,
            userId: member.user_id,
            channelKind: channel.kind ?? "channel",
            canClean,
            canRestrict,
            insertInto: form.modal?.content ?? null,
            onApplied: (applied) => applyMemberModeration(form, member, applied)
        });

    } catch (error) {
        Logger.error(error);
    }

}

/**
 * ***************************************************************************
 * applyMemberModeration - локальное применение успешных действий: отметки
 * строки участника в списке и ограничений автора в сообщениях открытого чата.
 * @param form - Форма участников.
 * @param member - Участник, над которым выполнялись действия.
 * @param applied - Успешные типы действий.
 * ***************************************************************************
 */
function applyMemberModeration(form: ChannelMembers, member: MemberRecord, applied: ModerationActionType[]): void {

    // Бан — отметка строки участника (пункт меню сменится на «Разблокировать»)
    if (applied.includes("ban")) form.store.update(member.user_id, { is_banned: true });

    // Отметки ограничений автора в сообщениях: их читает меню сообщений
    const marks: Partial<MessageRecord> = {};
    if (applied.includes("ban")) marks.author_is_blocked = true;
    if (applied.includes("mute")) marks.author_is_muted = true;
    if (!Object.keys(marks).length) return;

    // Форма сообщений канала может быть закрыта — тогда отмечать нечего;
    // поля пишутся на записи напрямую, как в меню сообщений (без перерисовки)
    const messages = FormsRegistry.getOwner<Messages>(`messages:${form.channelId}`);
    for (const record of messages?.store.getAll() ?? []) {
        if (record.author_id !== member.user_id) continue;
        Object.assign(record, marks);
    }

}
