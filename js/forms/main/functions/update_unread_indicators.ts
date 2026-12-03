// Импортируем utils
import { TabTitleNotifier } from "../../../utils/notifications/tab_title_notifier.js";

// Импортируем functions
import { updateFolderUnread } from "./update_folder_unread.js";

// Импортируем типы
import type { Main } from "../index.js";

/**
 * ***************************************************************************
 * Обновить все индикаторы непрочитанных сообщений: бейджи вкладок
 * папок и заголовок вкладки браузера. Единая точка вызова — при любом
 * изменении числа непрочитанных (новое сообщение, прочтение, старт).
 * @param form - Экземпляр формы.
 * @returns {void}
 * ***************************************************************************
 */
export function updateUnreadIndicators(form: Main): void {

    const total = updateFolderUnread(form);
    TabTitleNotifier.setUnread(total);

}
