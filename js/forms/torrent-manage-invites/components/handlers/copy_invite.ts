// Импортируем utils
import { copyText } from "../../../../utils/helpers/clipboard.js";

// Импортируем типы
import type { TorrentInvite } from "../../types.js";
import { t } from "../../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Копирование ссылки приглашения в буфер обмена.
 * @param item - Данные приглашения строки списка.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function copyInviteHandler(item: TorrentInvite): Promise<void> {

    const url = item.url || `${window.location.origin}/+${item.link}`;

    await copyText(url, {
        context: "[app][torrent-manage-invites]",
        successText: t("forms.torrent_manage_invites.components.toasts.success_copy"),
        errorText: t("forms.torrent_manage_invites.components.toasts.copy_error")
    });

}
