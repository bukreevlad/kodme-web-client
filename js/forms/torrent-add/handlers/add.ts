// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { FormsRegistry } from "../../../core/managers/forms_registry.js";
import { getErrorMessage } from "../../../utils/helpers/error_util.js";

// Импортируем components
import { Toast } from "../../../components/toast.js";

// Импортируем requests
import { addTorrentRequest } from "../../video/requests/add_torrent.js";

// Импортируем типы
import type { TorrentAdd } from "../index.js";
import type { Video } from "../../video/index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Добавление торрента по данным модалки: magnet-ссылка либо .torrent-файл.
 * Успешно добавленный торрент сразу появляется карточкой во вкладке
 * «Торренты».
 * @param form - Экземпляр модалки.
 * ***************************************************************************
 */
export async function addTorrentHandler(form: TorrentAdd): Promise<void> {

    // Без шаблона добавлять нечего
    const tpl = form.tpl;
    if (!tpl) return;

    // Устанавливаем элементы
    const source = tpl.querySelector<HTMLInputElement>(`:scope [name="source"]`);

    // Поле обязано входить в шаблон — иначе добавлять нечего
    if (!source) return;

    // Источник: выбранный .torrent-файл важнее текстового поля
    const torrentFile = form.file;
    const magnet = source.value.trim();

    if (!torrentFile && !magnet) {
        Toast.error(t("forms.torrent_add.toasts.source_required"));
        return;
    }

    try {

        // Запрос
        const response = await addTorrentRequest(torrentFile
            ? { source: await fileToBase64(torrentFile), source_type: "torrent" }
            : { source: magnet, source_type: "magnet" });

        // Проверка запроса
        if (response.status) {

            // Карточка торрента сразу во вкладку «Торренты»
            const video = FormsRegistry.getOwner<Video>("video");
            if (video && response.data?.id) {
                video.torrentStore.add(response.data);
            }

            // Toast
            Toast.success(t("forms.torrent_add.toasts.success"));

            // Закрываем модалку
            form.modal?.close();

        }

    } catch (error) {
        Logger.error(error);

        // Именованные ошибки валидации — человеческие тексты
        const message = getErrorMessage(error);
        if (message.includes("MAGNET_INVALID")) {
            Toast.error(t("forms.torrent_add.toasts.magnet_invalid"));
        } else if (message.includes("TORRENT_FILE_TOO_LARGE")) {
            Toast.error(t("forms.torrent_add.toasts.file_too_large"));
        } else if (message.includes("TORRENT_FILE_INVALID")) {
            Toast.error(t("forms.torrent_add.toasts.file_invalid"));
        } else if (message.includes("TORRENT_DUPLICATE")) {
            Toast.error(t("forms.torrent_add.toasts.duplicate"));
        } else if (message.includes("VIDEO_FILES_NOT_FOUND")) {
            Toast.error(t("forms.torrent_add.toasts.no_video_files"));
        } else {
            Toast.error(t("api.errors.server_error"));
        }

    }

}

/**
 * ***************************************************************************
 * Приватное: чтение файла .torrent в base64 (формат передачи движку).
 * @param file - Файл из file-инпута.
 * @returns Base64-содержимое файла без префикса data-url.
 * ***************************************************************************
 */
function fileToBase64(file: File): Promise<string> {

    return new Promise((resolve, reject) => {

        const reader = new FileReader();
        reader.onload = () => {
            const result = String(reader.result ?? "");
            resolve(result.slice(result.indexOf(",") + 1));
        };
        reader.onerror = () => reject(reader.error ?? new Error("FILE_READ_FAILED"));
        reader.readAsDataURL(file);

    });

}
