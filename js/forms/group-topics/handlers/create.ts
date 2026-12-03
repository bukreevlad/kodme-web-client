// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем forms
import { GroupTopicCreate } from "../../group-topic-create/index.js";

// Импортируем типы
import type { GroupTopics } from "../index.js";

/**
 * ***************************************************************************
 * Открытие формы создания новой темы группы из списка тем.
 * @param form - Форма.
 * ***************************************************************************
 */
export async function createHandler(form: GroupTopics): Promise<void> {

    try {

        // Открываем форму
        new GroupTopicCreate({ channelId: form.channel.id });

    } catch (error) {
        Logger.error(error);
    }

}
