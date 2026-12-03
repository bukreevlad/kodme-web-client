// Импортируем utils
import { toastError } from "../../../../../../utils/ui/toast_error.js";

// Импортируем requests
import { getPinnedRequest } from "../../../requests/get_pinned.js";

// Импортируем типы
import type { PinnedListDialog } from "../index.js";

/**
 * ***************************************************************************
 * loadPinnedListHandler - загрузка списка закреплённых сообщений: запрос
 * `[message]: get pinned` и отрисовка строк (свежие закрепы первыми).
 * @param dialog - Диалог списка закреплённых.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function loadPinnedListHandler(dialog: PinnedListDialog): Promise<void> {

    try {

        // Закреплённые сообщения канала
        const response = await getPinnedRequest({ channel_id: dialog.form.channelId });

        // Отрисовываем список
        dialog.update(response.data.messages);

    } catch (error) {
        toastError(error, { context: "[app][messages][pinned-list]" });
    }

}
