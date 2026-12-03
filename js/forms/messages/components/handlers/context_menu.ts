// Импортируем utils
import { Logger } from "../../../../utils/logs/logger.js";
import { readEventPoint } from "../../../../utils/dom/read_event_point.js";

// Импортируем functions
import { getSessionUserId } from "../../../main/functions/session_identity.js";

// Импортируем config
import { MESSAGES_REACTIONS } from "../../../../config/constants.js";

// Импортируем components
import { Overlay } from "../../../../components/overlay/index.js";
import { createPopoverMenu } from "../../../../components/overlay/popover_menu.js";

// Импортируем handlers
import { copyMessageHandler } from "./copy_message.js";
import { replyMessageHandler } from "./reply_message.js";
import { forwardMessageHandler } from "./forward_message.js";
import { editMessageHandler } from "./edit_message.js";
import { moderateMessageHandler } from "./moderate_message.js";
import { pinMessageHandler } from "./pin_message.js";
import { unpinMessageHandler } from "./unpin_message.js";
import { unbanMemberHandler } from "./unban_member.js";
import { removeTemporaryMessageHandler } from "./remove_temporary_message.js";
import { removePendingMessageHandler } from "./remove_pending_message.js";
import { resendMessageHandler } from "./resend_message.js";
import { sendReactionHandler } from "./send_reaction.js";

// Импортируем functions
import { canPinMessages } from "../functions/can_pin_messages.js";

// Импортируем типы
import type { PopoverMenuInput } from "../../../../components/overlay/popover_menu.js";
import type { MessageItem } from "../message.js";
import { t } from "../../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * contextMenuHandler - контекстное меню сообщения: реакции, копирование,
 * пересылка, ответ, редактирование и удаление (состав пунктов зависит от
 * состояния сообщения и прав пользователя).
 * @param event - Событие (мышь или тач).
 * @param message - Родительское сообщение.
 * ***************************************************************************
 */
export async function contextMenuHandler(event: Event, message: MessageItem): Promise<void> {

    try {

        // Получение координат из события: в MouseEvent они в clientX/clientY,
        // а в touch-событиях — в changedTouches
        const point = readEventPoint(event);
        const x = point?.x ?? 0;
        const y = point?.y ?? 0;

        // Определение списка элементов меню
        const menuItems: PopoverMenuInput[] = [];

        // Id текущего пользователя (для проверки авторства и прав)
        const sessionUserId = getSessionUserId();

        // ================================

        // menu item
        let reactions = document.createElement("div");
        reactions.classList.add("grid", "grid-cols-6", "rounded-md", "bg-[var(--second-bg)]", "gap-2", "p-2", "mb-2", "text-2xl");

        // Создаем реакции
        MESSAGES_REACTIONS.forEach(r => {

            // Создаем реакцию
            let reaction = document.createElement("span");

            // Добавляем в контейнер
            reaction.textContent = r;
            reaction.classList.add("cursor-pointer", "font-emoji", "hover:bg-[var(--color-black)]/10", "active:bg-[var(--color-black)]/15", "dark:hover:bg-white/10", "dark:active:bg-white/15", "rounded-md");

            reactions.append(reaction);
            reaction?.addEventListener("click", () => {
                sendReactionHandler(message, r);
                contextMenu.close();
            });

        });
        menuItems.push(reactions);

        // ================================

        // menu item
        let copy = {
            text: t("forms.messages.components.messages.context_menu.copy"),
            iconName: "Copy",
            onClick: () => copyMessageHandler(message)
        };
        menuItems.push(copy);

        // ================================

        // menu item
        let reSend = {
            text: t("forms.messages.components.messages.context_menu.resend"),
            iconName: "send-2",
            onClick: () => resendMessageHandler(message)
        };
        if (message.data.is_error_sending && message.data.is_temporary) {
            menuItems.push(reSend);
        }

        // ================================

        // menu item
        let reply = {
            text: t("forms.messages.components.messages.context_menu.reply"),
            iconName: "arrow-back-up-double",
            onClick: () => replyMessageHandler(message)
        };
        if ((message.data.channel_kind !== "channel") &&
            (!message.data.is_error_sending && !message.data.is_temporary) &&
            (!message.form.editedMessage)
        ) {
            menuItems.push(reply);
        }

        // ================================

        // menu item
        let forward = {
            text: t("forms.messages.components.messages.context_menu.forward"),
            iconName: "arrow-forward-up-double",
            onClick: () => forwardMessageHandler(message)
        };
        menuItems.push(forward);

        // ================================

        // menu item: закрепление доступно для сохранённых сообщений;
        // в диалоге и избранном — любому участнику, в остальных каналах —
        // создателю или модератору (точную проверку выполняет сервер)
        if (!message.data.is_error_sending && !message.data.is_temporary && !message.data.is_pending &&
            canPinMessages(message.form.channel)
        ) {
            if (message.data.is_pinned) {
                let unpin = {
                    text: t("forms.messages.components.messages.context_menu.unpin"),
                    iconName: "pinned-off",
                    onClick: () => unpinMessageHandler(message)
                };
                menuItems.push(unpin);
            } else {
                let pin = {
                    text: t("forms.messages.components.messages.context_menu.pin"),
                    iconName: "pin",
                    onClick: () => pinMessageHandler(message)
                };
                menuItems.push(pin);
            }
        }

        // ================================

        // menu item
        let edit = {
            text: t("forms.messages.components.messages.context_menu.edit"),
            iconName: "pencil",
            onClick: () => editMessageHandler(message)
        };
        // Пока идёт сохранение с файлами (is_pending) — редактировать
        // заново нельзя: вторая задача перезаписала бы первую в очереди
        if ((message.data.author_id === sessionUserId) &&
            (!message.data.is_error_sending && !message.data.is_temporary && !message.data.is_pending) &&
            (!message.data.forwarded_to_message_id)
        ) {
            menuItems.push(edit);
        }

        // ================================

        // Канал формы обязателен для проверки прав удаления — иначе
        // проверка упадёт в catch и меню не откроется
        if (!message.form.channel) return;

        // Имеет ли право удалять "Для всех" в обычных группах/личках
        const canDelete =
            message.form.channel.kind === "dialog" ||
            message.data.author_id === sessionUserId ||
            message.form.channel.owner_id === sessionUserId ||
            (message.form.channel.is_moderator && message.form.channel.can_deleted_message);

        // ================================

        // Пункты модерации: цель — автор сообщения; на своих сообщениях,
        // на сообщениях модераторов и создателя канала их не показываем
        const moderationChannel = message.form.channel;
        const moderationAuthor = message.data.author_id;
        const isModerationType = !!moderationChannel && moderationChannel.kind !== "dialog" && moderationChannel.kind !== "favorite";
        const isChannelOwner = !!moderationChannel && moderationChannel.owner_id === sessionUserId;
        const canClean = isModerationType && (isChannelOwner || (!!moderationChannel?.is_moderator && !!moderationChannel?.can_clean_messages));
        const canRestrict = isModerationType && (isChannelOwner || (!!moderationChannel?.is_moderator && !!moderationChannel?.can_restrict_members));

        // Цель не должна быть зрителем, модератором или создателем канала
        const moderationTargetAllowed = typeof moderationAuthor === "string" &&
            moderationAuthor !== sessionUserId &&
            moderationAuthor !== moderationChannel?.owner_id &&
            !message.data.is_moderator;

        // ================================

        // menu item: объединённый диалог действий — удаление сообщения,
        // чистка сообщений автора, бан и мут (по доступным правам)
        let moderate = {
            text: t("forms.messages.components.messages.context_menu.remove_more"),
            iconName: "trash",
            cssClasses: ["text-[var(--color-red)]"],
            onClick: () => moderateMessageHandler(message)
        };

        // Проверка
        if (!message.data.is_error_sending &&
            !message.data.is_temporary &&
            !message.data.is_pending &&
            (canDelete ||
                (canClean && moderationTargetAllowed) ||
                (canRestrict && moderationTargetAllowed && !message.data.author_is_blocked))) {
            menuItems.push(moderate);
        }

        // ================================

        // Разблокировать автора (снятие блокировки — вне диалога действий)
        if (canRestrict && moderationTargetAllowed && message.data.author_is_blocked) {
            menuItems.push({
                text: t("forms.messages.components.messages.context_menu.unban_user"),
                iconName: "refresh",
                onClick: () => unbanMemberHandler(message)
            });
        }

        // ================================

        // menu item
        let removeTemporary = {
            text: t("forms.messages.components.messages.context_menu.remove"),
            iconName: "trash",
            cssClasses: ["text-[var(--color-red)]"],
            onClick: () => removeTemporaryMessageHandler(message)
        };
        if (message.data.is_temporary && !message.data.is_pending) {
            menuItems.push(removeTemporary);
        }

        // ================================

        // menu item
        let removePending = {
            text: t("forms.messages.components.messages.context_menu.remove"),
            iconName: "trash",
            cssClasses: ["text-[var(--color-red)]"],
            onClick: () => removePendingMessageHandler(message)
        };
        if (message.data.is_pending) {
            menuItems.push(removePending);
        }

        // ================================

        // Открываем меню
        const contextMenu = new Overlay(createPopoverMenu(menuItems), {
            type: "popover",
            x: x,
            y: y
        });

        contextMenu.open();

    } catch (error) {
        Logger.error(error);
    }

}
