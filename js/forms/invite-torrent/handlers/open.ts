// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { getErrorMessage } from "../../../utils/helpers/error_util.js";

// Импортируем components
import { Toast } from "../../../components/toast.js";

// Импортируем requests
import { subscribeWithInviteRequest } from "../../video/requests/subscribe_with_invite.js";

// Импортируем типы
import type { InviteTorrent } from "../index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Принятие приглашения на торрент и открытие его просмотра.
 * @param form - Экземпляр формы.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function openHandler(form: InviteTorrent): Promise<void> {

    try {

        // Запрос
        const response = await subscribeWithInviteRequest({ invite: form.invite ?? "" });
        if (!response.status) return;

        // Toast
        Toast.success(t("forms.invite_torrent.toasts.success_subscribe"));

        // Закрываем форму
        form.modal?.close();

    } catch (error) {
        Logger.error(error);

        // Приглашение недействительно (истекло или исчерпано)
        const message = getErrorMessage(error);
        if (message.includes("INVITE_INVALID")) {
            Toast.error(t("forms.invite_torrent.toasts.invite_invalid"));
            return;
        }

        Toast.error(t("forms.invite_torrent.toasts.subscribe_error"));
    }

}
