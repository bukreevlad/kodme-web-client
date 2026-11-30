// Импортируем config
import { Socket } from "../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT_HEAVY } from "../../config/constants.js";

// Импортируем utils
import { Logger } from "../logs/logger.js";
import { getErrorMessage } from "../helpers/error_util.js";

// Импортируем forms
import { ForwardMessages } from "../../forms/forward-messages/index.js";

// Импортируем components
import { Toast } from "../../components/toast.js";

// Импортируем типы
import type { Answer } from "../../types/domain.js";
import { t } from "../i18n/index.js";

/**
 * Данные запроса «поделиться документами».
 */
export interface ShareDocumentData {

    /** Id документов (файлы треков, видео и т.п.). */
    document_ids: string[];

    /** Id каналов-получателей. */
    channel_ids: string[];

}

/**
 * Тексты тостов флоу «Поделиться» (локализуются вызывающей формой).
 */
export interface ShareDocumentsLabels {

    /** Текст тоста успеха. */
    success: string;

    /** Текст тоста «документ недоступен». */
    not_found: string;

}

/**
 * ***************************************************************************
 * Поделиться документами: в каждый канал уходит новое сообщение
 * с вложениями-ссылками на документы.
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу.
 * @param data - Данные запроса.
 * @returns Ответ сервера без данных.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 * ***************************************************************************
 */
export async function shareDocumentsRequest(data: ShareDocumentData): Promise<Answer<undefined>> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT_HEAVY)
        .emitWithAck<undefined>("[message]: share document", data);

}

/**
 * ***************************************************************************
 * shareDocuments - «Поделиться» документами: форма выбора каналов, затем
 * в выбранные каналы уходят сообщения с вложениями-ссылками на документы
 * (см. shareDocumentsRequest). Каналы без права публикации сервер
 * пропускает молча.
 * @param insertInto - Куда вставить форму выбора каналов.
 * @param documentIds - Id документов (файлы треков, видео и т.п.).
 * @param labels - Тексты тостов (локализуются вызывающей формой).
 * ***************************************************************************
 */
export function shareDocuments(insertInto: HTMLElement | null, documentIds: string[], labels: ShareDocumentsLabels): void {

    // Без документов делиться нечем
    if (documentIds.length === 0) return;

    // Отображаем форму выбора каналов
    new ForwardMessages({
        callback: async (channelIds) => {

            try {

                // Запрос к API
                await shareDocumentsRequest({
                    document_ids: documentIds,
                    channel_ids: channelIds
                });

                // Сообщение
                Toast.success(labels.success, { position: "bottom-center" });

            } catch (error) {
                Logger.error(error);

                // Флаг, что тост уже показан
                let isToastShown = false;
                const message = getErrorMessage(error);

                // Документ недоступен (чужой приватный либо не найден)
                if (message.includes("DOCUMENT_NOT_FOUND")) {
                    Toast.error(labels.not_found, { position: "bottom-center" });
                    isToastShown = true;
                }

                // Прочая ошибка сервера
                if (!isToastShown) {
                    Toast.error(t("api.errors.server_error"), { position: "bottom-center" });
                }

            }

        },
        options: { insertInto }
    });

}
