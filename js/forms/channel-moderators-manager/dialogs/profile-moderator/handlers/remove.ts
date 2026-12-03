// Импортируем utils
import { FormsRegistry } from "../../../../../core/managers/forms_registry.js";
import { Logger } from "../../../../../utils/logs/logger.js";

// Импортируем handlers
import { removeModeratorHandler } from "../../../handlers/remove_moderator.js";

// Импортируем типы
import { ChannelModeratorsManager } from "../../../index.js";
import type { ChannelProfileModerator } from "../index.js";

/**
 * ***************************************************************************
 * Удаление модератора из формы его настроек: общий обработчик показывает
 * диалог и запрос, при успехе настройки закрываются.
 * @param form - Форма настроек модератора.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function removeModeratorFromProfileHandler(form: ChannelProfileModerator): Promise<void> {

    try {

        // Список модераторов — форма, в которой открыты настройки
        const listForm = FormsRegistry.getOwner<ChannelModeratorsManager>(`channel-moderators-manager:${form.channelId}`);
        if (!listForm) return;

        // Диалог подтверждения, запрос и уборка строки — в общем обработчике
        await removeModeratorHandler(listForm, form.userId, () => form.modal?.close());

    } catch (error) {
        Logger.error(error);
    }

}
