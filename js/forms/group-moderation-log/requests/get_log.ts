// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";
import type { ModerationLogEntry } from "../types.js";

/**
 * Данные запроса страницы журнала модерации.
 */
export interface ModerationLogGetData {

    /** Id канала (канал, группа или тема). */
    channel_id: string;

    /** Id записи, после которой нужна следующая страница; без поля — начало журнала. */
    cursor_id?: string | undefined;

    /** Размер страницы (1–100). */
    limit?: number;

}

/**
 * Страница журнала модерации: записи (свежие первыми) и курсор следующей
 * страницы.
 */
export interface ModerationLogPage {

    /** Записи страницы. */
    entries: ModerationLogEntry[];

    /** Id последней записи страницы либо null, если журнал закончился. */
    next_cursor: string | null;

}

/**
 * ************************************************************************
 * Запрос страницы журнала модерации.
 * @param data - Данные запроса.
 * @returns Ответ сервера страницей записей журнала.
 * @throws Error сервера — разбирает вызывающий код (getLog).
 * ************************************************************************
 */
export async function getLogRequest(data: ModerationLogGetData): Promise<Answer<ModerationLogPage>> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<ModerationLogPage>("[moderation]: get log", data);

}
