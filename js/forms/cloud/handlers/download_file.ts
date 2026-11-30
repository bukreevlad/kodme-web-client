// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { PlatformBridge } from "../../../utils/platform.bridge.js";

// Импортируем components
import { Toast } from "../../../components/toast.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * Данные файла для скачивания через storage API.
 */
export interface DownloadFileData {

    /** Id документа (для storage URL). */
    document_id?: string | undefined;

    /** Id элемента (fallback для storage URL, если document_id нет). */
    id?: string;

    /** Токен доступа к файлу. */
    token?: string;

    /** Оригинальное имя файла. */
    file_name?: string;

    /** Имя элемента (сервер может отдать null, например у папки). */
    name?: string | null | undefined;

}

/**
 * ***************************************************************************
 * Скачивание файла нативным загрузчиком платформы (с токеном доступа к файлу).
 * @param data - Данные файла (document_id, file_name, token).
 * @returns Promise<void>.
 * ***************************************************************************
 */
export async function downloadFileHandler(data: DownloadFileData): Promise<void> {

    try {

        // Id документа (для storage URL); если поле отсутствует — берём id
        let documentId = data.document_id || data.id;

        // Загрузкой и её отменой управляет менеджер загрузок платформы
        const isStarted = PlatformBridge.downloadFile({
            document_id: documentId,
            file_token: data.token,
            file_name: data.file_name || data.name || "file"
        });

        // Старт не удался — сообщаем пользователю
        if (!isStarted) Toast.error(t("forms.cloud.toasts.download_error"));

    } catch (error) {

        Logger.error(error);
        Toast.error(t("forms.cloud.toasts.download_error"));

    }

}
