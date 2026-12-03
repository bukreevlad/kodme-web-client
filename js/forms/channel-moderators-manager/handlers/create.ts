// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем forms
import { Search } from "../../search/index.js";
import { ChannelAddModerator } from "../../channel-moderator-create/index.js";

// Импортируем типы
import type { ChannelModeratorsManager } from "../index.js";

/**
 * ***************************************************************************
 * Открытие поиска пользователей для назначения модератора: из выбранной
 * записи открывается форму добавления модератора канала.
 * @param form - Форма.
 * ***************************************************************************
 */
export async function createHandler(form: ChannelModeratorsManager): Promise<void> {

    try {

        // Открываем форму поиска
        new Search({
            allowSearchType: ["users", "bots"],
            searchType: "users",
            callback: (record) => {

                // Открываем форму добавления модератора
                new ChannelAddModerator({ user: record, channelId: form.channelId });

            },
            options: {
                insertInto: form.modal?.content,
            }
        });

    } catch (error) {
        Logger.error(error);
    }

}
