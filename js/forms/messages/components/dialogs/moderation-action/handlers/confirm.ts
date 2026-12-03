// Импортируем components
import { Toast } from "../../../../../../components/toast.js";

// Импортируем utils
import { toastError } from "../../../../../../utils/ui/toast_error.js";
import { t } from "../../../../../../utils/i18n/index.js";

// Импортируем functions
import { muteUntilIso } from "../functions/mute_duration.js";

// Импортируем requests
import { applyActionsRequest } from "../../../requests/apply_actions.js";
import { removeMessageRequest } from "../../../requests/remove_message.js";

// Импортируем типы
import type { ModerationAction, ModerationActionType } from "../../../requests/apply_actions.js";
import type { ModerationActionDialog } from "../index.js";

/** Типы действий, которые батч возвращает в results. */
const ACTION_TYPES: ModerationActionType[] = ["remove_message", "clean_user", "ban", "mute"];

/**
 * Выбор пользователя в диалоге модерации.
 */
interface ModerationSelection {

    /** Удалять для всех (false — только для себя; в канале и избранном всегда true, в режиме участника всегда false). */
    forAll: boolean;

    /** Удалить все сообщения автора. */
    clean: boolean;

    /** Забанить автора. */
    ban: boolean;

    /** Замутить автора. */
    mute: boolean;

    /** Момент окончания мута (ISO) либо null (навсегда). */
    until: string | null;

    /** Причина ограничения (пустая — не передаётся). */
    reason: string | null;

}

/**
 * Выбор действий модерации (без режима удаления).
 */
type ModerationChoice = Omit<ModerationSelection, "forAll">;

/**
 * ***************************************************************************
 * confirmHandler - подтверждение диалога модерации: удаление сообщения
 * штатным запросом либо модераторские действия одним батчем (в режиме
 * участника — всегда батч), тосты итога и поэлементных отказов, закрытие
 * только при полном успехе.
 * @param form - Диалог модерации.
 * ***************************************************************************
 */
export async function confirmHandler(form: ModerationActionDialog): Promise<void> {

    // Повторное нажатие во время запроса игнорируется
    if (form.isApplying) return;

    try {

        const selection = readSelection(form);

        // Модераторские действия есть либо режим участника — нужен батч;
        // в режиме сообщения без них достаточно штатного удаления
        const hasModeration = selection.clean || selection.ban || selection.mute;

        // Режим участника: без выбранного действия применять нечего
        if (form.options.target === "member" && !hasModeration) {
            Toast.warning(t("forms.moderation_action.toasts.select_action"), { position: "bottom-center" });
            return;
        }

        form.isApplying = true;
        form.confirmButton.setLoading(true);

        try {

            if (form.options.target !== "member" && !hasModeration) {

                // Простое удаление: для себя либо для всех (в канале и
                // избранном — всегда для всех)
                await removeMessageRequest({
                    message_id: form.options.messageId,
                    for_all: selection.forAll
                });
                await form.options.onApplied?.(["remove_message"]);
                Toast.success(t("forms.moderation_action.toasts.done"), { position: "bottom-center" });
                form.modal?.close();
                return;

            }

            // Модераторские действия (и удаление «для всех») — одним батчем
            await applyModerationBatch(form, selection);

        } finally {
            form.isApplying = false;
            form.confirmButton.setLoading(false);
        }

    } catch (error) {

        // Сеть/таймаут или отказ запроса: форма остаётся открытой,
        // повторное нажатие уходит с новым request_id
        toastError(error, { context: "[app][moderation][apply-actions]" });

    }

}

/**
 * ***************************************************************************
 * readSelection - прочитать выбор пользователя из элементов диалога.
 * @param form - Диалог модерации.
 * @returns Выбор пользователя.
 * ***************************************************************************
 */
function readSelection(form: ModerationActionDialog): ModerationSelection {

    // Режим участника: выбора удаления нет — только действия модерации
    if (form.options.target === "member") {
        return { forAll: false, ...readModerationChoice(form) };
    }

    const tpl = form.tpl;
    const kind = form.options.channelKind;

    // Канал и избранное: без выбора — удаление всегда полностью для всех
    if (kind === "channel" || kind === "favorite") {
        return { forAll: true, clean: false, ban: false, mute: false, until: null, reason: null };
    }

    // Личный диалог, группы и темы: режим удаления выбран всегда
    const mode = tpl?.querySelector<HTMLInputElement>("input[name=\"remove-mode\"]:checked")?.value ?? "self";

    // Личное удаление идёт без действий модерации: блок модерации
    // показывается только при удалении «для всех»
    if (mode === "self") {
        return { forAll: false, clean: false, ban: false, mute: false, until: null, reason: null };
    }

    return { forAll: true, ...readModerationChoice(form) };

}

/**
 * ***************************************************************************
 * readModerationChoice - выбор действий модерации из элементов диалога.
 * @param form - Диалог модерации.
 * @returns Выбранные действия с длительностью мута и причиной.
 * ***************************************************************************
 */
function readModerationChoice(form: ModerationActionDialog): ModerationChoice {

    const tpl = form.tpl;
    const clean = tpl?.querySelector<HTMLInputElement>("input[name=\"clean-user\"]")?.checked ?? false;
    const ban = tpl?.querySelector<HTMLInputElement>("input[name=\"ban-user\"]")?.checked ?? false;
    const mute = tpl?.querySelector<HTMLInputElement>("input[name=\"mute-user\"]")?.checked ?? false;
    const duration = tpl?.querySelector<HTMLInputElement>("input[name=\"mute-duration\"]:checked")?.value ?? "1h";
    const rawReason = tpl?.querySelector<HTMLInputElement>("input[name=\"reason\"]")?.value ?? "";

    // Причина — необязательная; пустая не передаётся
    const reason = rawReason.trim();

    return { clean, ban, mute, until: muteUntilIso(duration), reason: reason ? reason : null };

}

/**
 * ***************************************************************************
 * buildActions - собрать действия батча из выбора пользователя.
 * @param form - Диалог модерации.
 * @param selection - Выбор пользователя.
 * @returns Действия батча в каноничном порядке.
 * ***************************************************************************
 */
function buildActions(form: ModerationActionDialog, selection: ModerationSelection): ModerationAction[] {

    const actions: ModerationAction[] = [];

    // В батче удаляется только «для всех» и только в режиме сообщения:
    // личное удаление вместе с действиями модерации не выполняется
    if (selection.forAll && form.options.target !== "member") {
        actions.push({ type: "remove_message", message_id: form.options.messageId });
    }
    if (selection.clean) actions.push({ type: "clean_user", user_id: form.options.userId });

    if (selection.ban) {
        const action: ModerationAction = { type: "ban", user_id: form.options.userId };
        if (selection.reason) action.reason = selection.reason;
        actions.push(action);
    }

    if (selection.mute) {
        const action: ModerationAction = { type: "mute", user_id: form.options.userId, until: selection.until };
        if (selection.reason) action.reason = selection.reason;
        actions.push(action);
    }

    return actions;

}

/**
 * ***************************************************************************
 * applyModerationBatch - пакетное применение действий: успешные применяются
 * локально, каждый отказ получает свой тост, диалог закрывается только
 * при полном успехе.
 * @param form - Диалог модерации.
 * @param selection - Выбор пользователя.
 * ***************************************************************************
 */
async function applyModerationBatch(form: ModerationActionDialog, selection: ModerationSelection): Promise<void> {

    const answer = await applyActionsRequest({ channel_id: form.options.channelId, actions: buildActions(form, selection) });
    const results = Array.isArray(answer.data?.results) ? answer.data.results : [];

    const applied: ModerationActionType[] = [];
    let failed = 0;

    for (const result of results) {

        if (result.status === "ok") {
            const type = toActionType(result.type);
            if (type) applied.push(type);
            continue;
        }

        failed++;

        // Отказ приходит строкой батча, а не исключением: текст сервера
        // либо универсальный тост по коду
        toastError({ code: result.code, message: result.message }, { context: "[app][moderation][apply-actions]" });

    }

    // Успешные действия применяются к локальному состоянию и при частичных отказах
    if (applied.length) await form.options.onApplied?.(applied);

    // Полный успех — итог и закрытие; частичные отказы оставляют форму открытой
    if (failed === 0) {
        Toast.success(t("forms.moderation_action.toasts.done"), { position: "bottom-center" });
        form.modal?.close();
    }

}

/**
 * ***************************************************************************
 * toActionType - привести тип действия из ответа батча к известному типу.
 * @param value - Тип действия из results.
 * @returns Известный тип либо null для неизвестного.
 * ***************************************************************************
 */
function toActionType(value: string): ModerationActionType | null {

    for (const type of ACTION_TYPES) {
        if (type === value) return type;
    }

    return null;

}
