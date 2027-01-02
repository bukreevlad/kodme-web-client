// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { getErrorMessage } from "../../../utils/helpers/error_util.js";

// Импортируем components
import { Toast } from "../../../components/toast.js";

// Импортируем forms
import { RemoveTorrentDialog } from "../dialogs/remove_torrent/index.js";

// Импортируем requests
import { removeTorrentRequest } from "../requests/remove_torrent.js";

// Импортируем типы
import type { TorrentItem } from "../types.js";
import type { Video } from "../index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Удаление торрента из коллекции: диалог подтверждения, затем карточка
 * снимается из стора (список перерисовывается подпиской стора), сервер
 * чистит файлы и доступы.
 * @param form - Экземпляр формы.
 * @param torrent - Данные торрента.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function removeTorrentHandler(form: Video, torrent: TorrentItem): Promise<void> {

    try {

        // Диалог подтверждения удаления (подписи берёт сам)
        const dialogConfirm = new RemoveTorrentDialog({
            torrentId: torrent.id,
            insertInto: form.content,
            callback: async (response) => {

                try {

                    // Если пользователь отказался — ничего не делаем
                    if (!response) return;

                    // Запрос на сервер
                    const result = await removeTorrentRequest({ torrent_id: torrent.id });

                    // Проверка запроса
                    if (result.status) {

                        // Закрываем диалог
                        dialogConfirm?.modal?.close();

                        // Toast
                        Toast.success(t("forms.video.torrents.toasts.removed"));

                        // Снимаем карточку из стора — DOM снимет подписка стора
                        form.torrentStore.remove(torrent.id);

                    }

                } catch (error) {
                    Logger.error(error);
                    Toast.error(getErrorMessage(error) || t("forms.video.torrents.toasts.remove_error"));
                }

            }
        });

    } catch (error) {
        Logger.error(error);
        Toast.error(getErrorMessage(error) || t("forms.video.torrents.toasts.remove_error"));
    }

}
