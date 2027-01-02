// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";
import type { TorrentFileInfo, TorrentItem } from "../types.js";

/**
 * **************************************************************************
 * Данные запроса добавления торрента.
 **************************************************************************
 */
export interface AddTorrentData {

    /** Magnet-ссылка либо base64-содержимое .torrent-файла. */
    source: string;

    /** Тип источника. */
    source_type: "magnet" | "torrent";

    /** Индексы файлов для загрузки (null — все файлы торрента). */
    files?: number[] | null;

}

/**
 * **************************************************************************
 * Ответ сервера: карточка добавленного торрента с его файлами.
 **************************************************************************
 */
export interface AddTorrentResult extends Answer<TorrentItem & {
    /** Файлы торрента. */
    files: TorrentFileInfo[];
}> { }

/**
 * **************************************************************************
 * Запрос добавления торрента (magnet либо .torrent).
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код.
 * @param data - Данные запроса.
 * @returns Ответ сервера добавленным торрентом.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 **************************************************************************
 */
export async function addTorrentRequest(data: AddTorrentData): Promise<AddTorrentResult> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<AddTorrentResult["data"]>("[torrents-media]: add torrent", data);

}
