// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { Icons } from "../../../utils/icons.js";
import { TimeAgoFormatter } from "../../../utils/date/time_ago_formatter.js";

// Импортируем functions
import { actionLabel } from "../functions/action_label.js";

// Импортируем типы
import type { ChannelModerationLog } from "../index.js";
import type { ModerationLogAction, ModerationLogEntry } from "../types.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Иконки действий журнала: общая иконка для пар действий (бан/мут, снятие
 * ограничений, удаления) — отдельная иконка на каждое действие не нужна.
 * ***************************************************************************
 */
const ACTION_ICONS: Partial<Record<ModerationLogAction, string>> = {
    ban: "ban",
    unban: "user-check",
    mute: "ban",
    unmute: "user-check",
    clean_user: "trash",
    remove_message: "trash",
    pin: "pin",
    unpin: "pin",
    edit_info: "pencil",
    topic_create: "folder-plus",
    topic_rename: "pencil",
    topic_delete: "trash",
    apply_actions: "list-details"
};

/**
 * ***************************************************************************
 * LOG_ENTRY_ITEM - строка записи журнала модерации.
 *
 * Read-only строка: действие, автор, цель, время и причина. DOM-копия
 * регистрируется в реестре стора формы — стор снимет её при удалении записи.
 * ***************************************************************************
 */
export class LogEntryItem {

    /** Форма-владелец строки. */
    form: ChannelModerationLog;

    /** Данные строки (запись журнала из стора). */
    data: ModerationLogEntry;

    /** DOM-элемент строки. */
    element: HTMLElement;

    /**
     * ***************************************************************************
     * Создать строку записи журнала.
     * @param form - Форма-владелец.
     * @param data - Данные записи журнала.
     * ***************************************************************************
     */
    constructor(form: ChannelModerationLog, data: ModerationLogEntry) {

        // Записываем данные
        this.form = form;
        this.data = data;

        // Создаем DOM-элемент из шаблона
        this.element = this._template();

        // Регистрируем DOM-копию строки в реестре стора
        this.form.store.registerDomElement(this.data.id, this.element);

        // Устанавливаем начальные данные
        this._setup(this.data);

    }

    /**
     * ***************************************************************************
     * Шаблон элемента (Private Method).
     * DOMParser создаёт DOM без innerHTML.
     * ***************************************************************************
     */
    _template(): HTMLElement {

        const element = new DOMParser().parseFromString(`
            <div class="item flex flex-row gap-3 p-3 rounded-lg bg-[var(--second-bg)]/40">
                <div data-icon class="flex items-center justify-center shrink-0 w-10 h-10 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]"></div>
                <div class="flex flex-col gap-1 justify-center min-w-0 flex-1">
                    <div class="flex flex-row gap-2 items-baseline justify-between">
                        <span data-action class="font-semibold text-sm truncate"></span>
                        <span data-time class="text-xs text-secondary shrink-0"></span>
                    </div>
                    <div data-users class="text-xs text-secondary truncate"></div>
                    <div data-reason class="text-xs text-secondary truncate"></div>
                </div>
            </div>
        `, "text/html").querySelector<HTMLElement>(".item");

        // Своя разметка всегда содержит «.item» — без элемента элемент списка не создаётся
        if (!element) throw new Error("Не найден шаблон: .item");

        return element;

    }

    /**
     * ***************************************************************************
     * Установка/Перерисовка данных (Private Method).
     * @param data - Данные записи журнала.
     * ***************************************************************************
     */
    _setup(data: ModerationLogEntry): void {

        try {

            // invariant: все селекторы ниже есть в шаблоне строки
            const iconBox = this.element.querySelector<HTMLElement>(":scope [data-icon]");
            const action = this.element.querySelector<HTMLElement>(":scope [data-action]");
            const time = this.element.querySelector<HTMLElement>(":scope [data-time]");
            const users = this.element.querySelector<HTMLElement>(":scope [data-users]");
            const reason = this.element.querySelector<HTMLElement>(":scope [data-reason]");

            // Иконка действия
            const icon = Icons.icon(ACTION_ICONS[data.action] ?? "history", { settings: { size: 20 } });
            if (iconBox && icon) iconBox.appendChild(icon);

            // Действие: для пакетного действия — с числом применённых действий
            const rawResults = data.payload?.results;
            const resultsCount = Array.isArray(rawResults) ? rawResults.length : 0;
            if (action) {
                const label = actionLabel(data.action);
                action.textContent = resultsCount > 0
                    ? `${label} · ${t("forms.channel_moderation_log.components.entry.actions_count", { count: resultsCount })}`
                    : label;
            }

            // Время действия
            if (time) time.textContent = new TimeAgoFormatter(data.created_at, "datetime").formattedTime;

            // Автор и цель действия («автор → цель», без цели — только автор)
            const people = [data.actor_name, data.target_name]
                .filter((name): name is string => typeof name === "string" && name.length > 0);
            if (users) {
                users.textContent = people.join(" → ");
                users.classList.toggle("hidden", people.length === 0);
            }

            // Причина ограничения (если указана)
            if (reason) {
                reason.textContent = data.reason
                    ? `${t("forms.channel_moderation_log.components.entry.reason")}: ${data.reason}`
                    : "";
                reason.classList.toggle("hidden", !data.reason);
            }

        } catch (error) {
            Logger.error(error);
        }

    }

}
