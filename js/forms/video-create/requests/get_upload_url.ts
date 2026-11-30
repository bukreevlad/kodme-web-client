// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT_UPLOAD } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";
import type { CloudUploadTarget } from "../../cloud/requests/get_upload_file_url.js";

/**
 * Данные запроса пре-подписанного URL загрузки файла видео.
 */
export interface GetUploadUrlData {

    /** Оригинальное имя файла. */
    file_name: string;

    /** MIME-тип файла. */
    mime_type: string;

    /** Размер файла в байтах. */
    size: number;

}

/**
 * Цели загрузки и документ для сохранения видео.
 */
export interface VideoUploadUrlResult {

    /** Id документа (дальше идёт в "save"). */
    document_id: string;

    /** Цели загрузки в S3 (оригинал). */
    targets: CloudUploadTarget[];

}

/**
 * ***************************************************************************
 * Получение пре-подписанного URL для загрузки файла видео в S3.
 * @param data - Данные запроса.
 * @returns Ответ сервера целями загрузки.
 * @throws Error сервера — разбирает вызывающий код (handlers/upload.ts).
 * ***************************************************************************
 */
export async function getUploadUrlRequest(data: GetUploadUrlData): Promise<Answer<VideoUploadUrlResult>> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT_UPLOAD)
        .emitWithAck<VideoUploadUrlResult>("[video]: get upload url", data);

}
