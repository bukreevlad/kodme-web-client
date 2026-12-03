// Импортируем utils
import { t } from "../../../utils/i18n/index.js";

// Импортируем типы
import type { ModerationLogAction } from "../types.js";

/**
 * ***************************************************************************
 * Локализованное имя действия журнала модерации.
 * @param action - Действие из записи журнала.
 * @returns Имя действия; для неизвестного значения — общий ярлык.
 * ***************************************************************************
 */
export function actionLabel(action: ModerationLogAction): string {

    switch (action) {
        case "ban": return t("forms.channel_moderation_log.actions.ban");
        case "unban": return t("forms.channel_moderation_log.actions.unban");
        case "mute": return t("forms.channel_moderation_log.actions.mute");
        case "unmute": return t("forms.channel_moderation_log.actions.unmute");
        case "clean_user": return t("forms.channel_moderation_log.actions.clean_user");
        case "remove_message": return t("forms.channel_moderation_log.actions.remove_message");
        case "pin": return t("forms.channel_moderation_log.actions.pin");
        case "unpin": return t("forms.channel_moderation_log.actions.unpin");
        case "edit_info": return t("forms.channel_moderation_log.actions.edit_info");
        case "topic_create": return t("forms.channel_moderation_log.actions.topic_create");
        case "topic_rename": return t("forms.channel_moderation_log.actions.topic_rename");
        case "topic_delete": return t("forms.channel_moderation_log.actions.topic_delete");
        case "apply_actions": return t("forms.channel_moderation_log.actions.apply_actions");
        default: return t("forms.channel_moderation_log.actions.unknown");
    }

}
