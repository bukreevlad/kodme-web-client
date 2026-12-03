// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем dialogs
import { RemoveGroupTopic } from "../dialogs/remove/index.js";

// Импортируем типы
import type { GroupTopicSettings } from "../index.js";

/**
 * ***************************************************************************
 * Полное удаление темы: открывает диалог подтверждения с предупреждением о
 * последствиях (запрос, тост и закрытие слоёв выполняет сам диалог).
 * @param form - Форма.
 * ***************************************************************************
 */
export async function removeHandler(form: GroupTopicSettings): Promise<void> {

    try {

        // Открываем диалог подтверждения
        new RemoveGroupTopic({
            channelId: form.channelId,
            topicName: form.settings?.name ?? null,
            parentChannelId: form.settings?.parent_channel_id ?? null
        });

    } catch (error) {
        Logger.error(error);
    }

}
