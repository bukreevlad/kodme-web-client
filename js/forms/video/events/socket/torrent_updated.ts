// Импортируем config
import { Socket } from "../../../../config/socket.js";

// Импортируем utils
import { Logger } from "../../../../utils/logs/logger.js";
import { FormsRegistry } from "../../../../core/managers/forms_registry.js";

// Импортируем типы
import { isTorrentItem } from "../../types.js";
import type { Video } from "../../index.js";

/** Флаг однократной подписки (форма Video создаётся в нескольких инстансах). */
let subscribed = false;

/**
 * ***************************************************************************
 * Подписка на обновление карточки торрента: сервер пушит событие после
 * загрузки метаданных magnet (файлы, размер, имя). Карточка перерисовывается
 * по точечному событию стора — здесь только обновление данных.
 * ***************************************************************************
 */
export function subscribeTorrentUpdated(): void {

    // Вторая и последующие формы Video уже не подписываются
    if (subscribed) return;
    subscribed = true;

    // ***************************************************************************
    // Обновление карточки торрента
    // ***************************************************************************
    Socket.client.on("[torrents-media]: torrent updated", (data) => {
        Logger.debug("[app][ws]::[torrents-media]: torrent updated", data);

        try {

            // Стор шлёт payload как unknown — сверяемся guard'ом
            if (!isTorrentItem(data)) return;

            // Обновляем карточку во всех открытых формах Video (раздел
            // и страницы авторов), где торрент уже есть в списке
            const forms = [
                FormsRegistry.getOwner<Video>("video"),
                ...FormsRegistry.getOwners<Video>("video:")
            ];
            for (const form of forms) {
                if (form?.torrentStore.get(data.id)) {
                    form.torrentStore.update(data.id, data);
                }
            }

        } catch (error) {
            Logger.error(error);
        }

    });

}
