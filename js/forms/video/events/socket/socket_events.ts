// Импортируем events
import { subscribeTorrentUpdated } from "./torrent_updated.js";

/**
 * ***************************************************************************
 * Подписки сокета формы Video: все события формы живут здесь.
 * ***************************************************************************
 */
export function subscribeSocketEvents(): void {

    subscribeTorrentUpdated();

}
