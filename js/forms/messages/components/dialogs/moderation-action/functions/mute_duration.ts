// Импортируем utils
import { t } from "../../../../../../utils/i18n/index.js";

/** Миллисекунды в часе. */
const MS_PER_HOUR = 60 * 60 * 1000;

/**
 * ***************************************************************************
 * muteDurationMs - длительность мута в миллисекундах по значению выбора.
 * @param value - Значение выбранной длительности (1h/8h/1d/7d/forever).
 * @returns Миллисекунды срока либо null для «навсегда».
 * ***************************************************************************
 */
export function muteDurationMs(value: string): number | null {

    switch (value) {
        case "8h": return 8 * MS_PER_HOUR;
        case "1d": return 24 * MS_PER_HOUR;
        case "7d": return 7 * 24 * MS_PER_HOUR;
        case "forever": return null;
        // 1h и любое неизвестное значение — минимальный срок
        default: return MS_PER_HOUR;
    }

}

/**
 * ***************************************************************************
 * muteUntilIso - момент окончания мута (ISO) по выбранной длительности.
 * @param value - Значение выбранной длительности.
 * @returns ISO-момент окончания либо null для «навсегда».
 * ***************************************************************************
 */
export function muteUntilIso(value: string): string | null {

    const ms = muteDurationMs(value);
    return ms === null ? null : new Date(Date.now() + ms).toISOString();

}

/**
 * ***************************************************************************
 * formatMuteHint - пояснение последствий мута для выбранной длительности:
 * участник остаётся, но не может писать до момента окончания срока.
 * @param value - Значение выбранной длительности.
 * @returns Текст пояснения.
 * ***************************************************************************
 */
export function formatMuteHint(value: string): string {

    const ms = muteDurationMs(value);

    // «Навсегда» — отдельный текст без момента
    if (ms === null) return t("forms.moderation_action.hint_mute_forever");

    const moment = new Date(Date.now() + ms).toLocaleString([], {
        day: "numeric", month: "long", hour: "2-digit", minute: "2-digit"
    });

    return t("forms.moderation_action.hint_mute_until", { moment });

}
