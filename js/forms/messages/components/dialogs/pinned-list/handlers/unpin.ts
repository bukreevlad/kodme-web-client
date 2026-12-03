// Импортируем utils
import { Logger } from "../../../../../../utils/logs/logger.js";

// Импортируем handlers
import { unpinMessageHandler } from "../../../handlers/unpin_message.js";

// Импортируем типы
import type { MessageRecord } from "../../../../types.js";
import type { PinnedListDialog } from "../index.js";

/**
 * ***************************************************************************
 * unpinItemHandler - открепление из списка закреплённых: тот же
 * обработчик, что и в контекстном меню сообщения, плюс уборка строки;
 * пустой список показывает пустое состояние.
 * @param dialog - Диалог списка закреплённых.
 * @param data - Данные закреплённого сообщения.
 * @param row - DOM-элемент строки.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function unpinItemHandler(dialog: PinnedListDialog, data: MessageRecord, row: HTMLElement): Promise<void> {

    try {

        // Открепление (тост результата показывает обработчик сообщения)
        const isDone = await unpinMessageHandler({ form: dialog.form, data, element: row });
        if (!isDone) return;

        // Убираем строку из списка
        row.remove();
        if (dialog.list && dialog.list.children.length === 0) dialog.update([]);

    } catch (error) {
        Logger.error(error);
    }

}
