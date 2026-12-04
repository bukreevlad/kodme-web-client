// Импортируем сторонние пакеты
import { FormsRegistry } from "../../../../../core/managers/forms_registry.js";
import { OverlayScrollbars } from "overlayscrollbars";

// Импортируем config
import { CDM_MODAL_CLASSES, CDM_MODAL_CONTENT_CLASSES, CDM_MODAL_FOOTER_CLASSES, CDM_MODAL_HEADER_CLASSES } from "../../../../../config/constants.js";

// Импортируем utils
import { Logger } from "../../../../../utils/logs/logger.js";
import { t } from "../../../../../utils/i18n/index.js";

// Импортируем components
import { Overlay } from "../../../../../components/overlay/index.js";
import { Buttons } from "../../../../../components/buttons.js";
import { Toggle } from "../../../../../components/toggle.js";
import { Inputs } from "../../../../../components/inputs.js";

// Импортируем functions
import { formatMuteHint } from "./functions/mute_duration.js";

// Импортируем handlers
import { confirmHandler } from "./handlers/confirm.js";

// Импортируем типы
import type { ModerationActionType } from "../../requests/apply_actions.js";
import type { ToggleOptions } from "../../../../../components/toggle.js";
import type { ChannelKind } from "../../../../../types/domain.js";

/**
 * Общая часть данных объединённого диалога модерации.
 */
interface ModerationActionDataBase {

    /** Id канала. */
    channelId: string;

    /** Id пользователя-цели (автора сообщения либо участника). */
    userId: string;

    /** Вид чата — определяет состав блоков диалога. */
    channelKind: ChannelKind;

    /** Показывать «Удалить все сообщения автора». */
    canClean: boolean;

    /** Показывать бан и мут. */
    canRestrict: boolean;

    /** Куда вставить диалог. */
    insertInto?: HTMLElement | null | undefined;

    /** Локальное применение успешных действий (хранилище сообщений). */
    onApplied?: ((applied: ModerationActionType[]) => void | Promise<void>) | undefined;

}

/**
 * Режим «сообщение»: удаление сообщения (для себя/для всех) и действия
 * модерации над его автором.
 */
export interface ModerationActionMessageData extends ModerationActionDataBase {

    /** Режим диалога (по умолчанию — «сообщение»). */
    target?: "message" | undefined;

    /** Id сообщения (для удаления). */
    messageId: string;

}

/**
 * Режим «участник»: действия модерации над участником без удаления
 * сообщения (диалог открывается из меню участника).
 */
export interface ModerationActionMemberData extends ModerationActionDataBase {

    /** Режим диалога. */
    target: "member";

}

/**
 * Данные объединённого диалога модерации: режим «сообщение» либо
 * режим «участник».
 */
export type ModerationActionDialogData = ModerationActionMessageData | ModerationActionMemberData;

/**
 * ***************************************************************************
 * ModerationActionDialog - объединённый диалог модерации: в режиме сообщения
 * удаление сообщения (для себя/для всех) и, в группах и темах, действия
 * модерации — чистка сообщений автора, бан и мут с длительностью и причиной;
 * в режиме участника — только действия модерации над участником. Состав
 * блоков зависит от режима, вида чата и прав пользователя, итог применения —
 * поэлементный (частичные отказы не закрывают диалог).
 * ***************************************************************************
 */
export class ModerationActionDialog {

    /** Настройки диалога. */
    options: ModerationActionDialogData;

    /** Шаблон диалога. */
    tpl: HTMLElement | null = null;

    /** Модальное окно диалога. */
    modal: Overlay | null = null;

    /** Кнопка подтверждения (лоадер вешается на неё). */
    confirmButton: Buttons;

    /** Идёт ли применение действий (защита от повторного нажатия). */
    isApplying = false;

    /** Экземпляр OverlayScrollbars. */
    osListScrollInstance: OverlayScrollbars | null = null;

    /**
     * ***************************************************************************
     * Диалог.
     * @param data - Данные (канал, цель, вид чата, права, настройки, callback).
     * ***************************************************************************
     */
    constructor(data: ModerationActionDialogData) {

        // Устанавливаем настройки
        this.options = data;

        // Кнопка подтверждения создаётся экземпляром — на неё вешается лоадер;
        // в режиме участника и с блоком модерации подтверждение — «Применить»,
        // без него — «Удалить»
        this.confirmButton = Buttons.danger({
            shape: "square",
            attributes: ["action-confirm"],
            classes: ["w-full"],
            text: this._isMemberMode() || this._hasModerationBlock()
                ? t("forms.moderation_action.action_apply")
                : t("forms.moderation_action.action_delete")
        });

        // Проверяем, существует ли уже экземпляр: ключ привязан к цели
        // (канал + пользователь + сообщение) — у каждой цели свой экземпляр
        const opened = FormsRegistry.getOwner<ModerationActionDialog>(`shared-moderation-dialogs-moderation-action:${data.channelId}:${data.userId}:${"messageId" in data ? data.messageId : ""}`);
        if (opened) return opened;

        // Инициализация
        this._init();

    }

    /**
     * ***************************************************************************
     * Инициализация.
     * ***************************************************************************
     */
    async _init(): Promise<void> {

        // Открытие
        await this._open();

    }

    /**
     * ***************************************************************************
     * Открытие.
     * ***************************************************************************
     */
    async _open(): Promise<void> {

        try {

            // Шаблон диалога
            this.tpl = this._template();

            if (!this.tpl) return;

            // Модальное окно
            this.modal = new Overlay(this.tpl, {
                type: "modal",
                owner: this,
                id: `shared-moderation-dialogs-moderation-action:${this.options.channelId}:${this.options.userId}:${"messageId" in this.options ? this.options.messageId : ""}`,
                insertInto: this.options.insertInto,
                closeOnEsc: true,
                closeOnOverlay: true,
                onBeforeOpen: async () => await this._onBeforeOpen(),
                onOpen: async () => await this._onOpen(),
                onBeforeClose: () => this._onBeforeClose()
            });

            // Открываем диалог
            this.modal.open();

        } catch (error) {
            Logger.error(error);
        }

    }

    /**
     * ***************************************************************************
     * Обработчики.
     * ***************************************************************************
     */
    _handlers(): void {

        try {

            // Обработчики вешаются на узлы шаблона — без него нечего слушать
            if (!this.tpl) return;

            // Закрыть из шапки
            let headerClose = this.tpl.querySelector(":scope >.header [action-close]");
            headerClose?.addEventListener("click", () => this.modal?.close());

            // Отмена
            let close = this.tpl.querySelector(":scope >.footer [action-close]");
            close?.addEventListener("click", () => this.modal?.close());

            // Подтверждение (лоадер вешает обработчик на кнопку)
            this.confirmButton.dom.addEventListener("click", () => confirmHandler(this));

            // Блок модерации следует режиму удаления: действия модерации
            // имеют смысл только с удалением «для всех»
            for (const radio of this.tpl.querySelectorAll<HTMLInputElement>("input[name=\"remove-mode\"]")) {
                radio.addEventListener("change", () => {
                    this._updateModerationBlock();
                    this._updateSubmitLabel();
                });
            }

            // Бан и мут взаимоисключающие: переключение снимает второй
            const banInput = this.tpl.querySelector<HTMLInputElement>("input[name=\"ban-user\"]");
            const muteInput = this.tpl.querySelector<HTMLInputElement>("input[name=\"mute-user\"]");
            banInput?.addEventListener("change", () => {
                if (banInput.checked && muteInput?.checked) {
                    muteInput.checked = false;
                    // Программное снятие не генерирует change — блок мута скрываем сами
                    this._updateMuteBlock();
                }
                this._updateBanHint();
                this._updateReason();
            });
            muteInput?.addEventListener("change", () => {
                if (muteInput.checked && banInput?.checked) banInput.checked = false;
                this._updateMuteBlock();
                this._updateReason();
            });

            // Пояснение мута следует за выбранной длительностью
            for (const radio of this.tpl.querySelectorAll<HTMLInputElement>("input[name=\"mute-duration\"]")) {
                radio.addEventListener("change", () => this._updateMuteHint());
            }

            // Начальное состояние переключателей
            this._updateModerationBlock();
            this._updateBanHint();
            this._updateReason();
            this._updateMuteBlock();
            this._updateSubmitLabel();

        } catch (error) {
            Logger.error(error);
        }

    }

    /**
     * ***************************************************************************
     * Настройка диалога перед открытием.
     * ***************************************************************************
     */
    async _onBeforeOpen(): Promise<void> {

        try {

            // Элементы заполняются из шаблона — без него нечего настраивать
            if (!this.tpl) return;

            // Кнопка подтверждения подменяет слот шаблона (лоадер — на ней)
            this.tpl.querySelector("[data-confirm-slot]")?.replaceWith(this.confirmButton.dom);

            // Инициализируем скролл (скролл-контейнер входит в шаблон)
            const content = this.tpl.querySelector<HTMLElement>(":scope >.content");
            if (content) {
                this.osListScrollInstance = OverlayScrollbars(content, {
                    scrollbars: { autoHide: "scroll" }, overflow: { x: "hidden", y: "scroll" }
                });
            }

            // Активируем переключатели
            Toggle.hydrate(this.tpl);

            // Стартовое состояние блока мута и пояснение по длительности
            this._updateMuteBlock();
            this._updateMuteHint();

        } catch (error) {
            Logger.error(error);
        }

    }

    /**
     * ***************************************************************************
     * Диалог открылся.
     * ***************************************************************************
     */
    async _onOpen(): Promise<void> {

        // Устанавливаем обработчики
        this._handlers();

    }

    /**
     * ***************************************************************************
     * Действия при закрытии диалога.
     * ***************************************************************************
     */
    _onBeforeClose(): void {


    }

    /**
     * ***************************************************************************
     * Режим «участник»: диалог открыт из меню участника — действия над ним
     * без удаления сообщения.
     * @returns {boolean} - Да, если режим участника.
     * ***************************************************************************
     */
    _isMemberMode(): boolean {

        return this.options.target === "member";

    }

    /**
     * ***************************************************************************
     * Есть ли в диалоге блок модерации (чистка/бан/мут): в режиме участника —
     * при доступных правах; в режиме сообщения — только группы, темы и чаты
     * конференций/трансляций при доступных правах.
     * @returns {boolean} - Показывать блок модерации.
     * ***************************************************************************
     */
    _hasModerationBlock(): boolean {

        if (this._isMemberMode()) return this.options.canClean || this.options.canRestrict;

        const kind = this.options.channelKind;
        const isChatLike = kind === "group" || kind === "topic" || kind === "meet_chat" || kind === "cast_chat";
        return isChatLike && (this.options.canClean || this.options.canRestrict);

    }

    /**
     * ***************************************************************************
     * _updateModerationBlock - видимость блока модерации: в режиме сообщения
     * действия модерации доступны только вместе с удалением «для всех»,
     * в режиме участника блок виден всегда.
     * @returns {void}
     * ***************************************************************************
     */
    _updateModerationBlock(): void {

        // Режим участника: блока удаления нет — действия видны сразу
        if (this._isMemberMode()) return;

        const block = this.tpl?.querySelector<HTMLElement>("[data-moderation]");
        if (!block) return;
        const mode = this.tpl?.querySelector<HTMLInputElement>("input[name=\"remove-mode\"]:checked")?.value ?? "self";

        // Пара hidden/flex из JS: hidden нельзя держать рядом с display-классом
        const visible = mode === "all";
        block.classList.toggle("hidden", !visible);
        block.classList.toggle("flex", visible);

    }

    /**
     * ***************************************************************************
     * _updateBanHint - пояснение последствий бана видно, когда выбран бан.
     * @returns {void}
     * ***************************************************************************
     */
    _updateBanHint(): void {

        const hint = this.tpl?.querySelector<HTMLElement>("[data-ban-hint]");
        const ban = this.tpl?.querySelector<HTMLInputElement>("input[name=\"ban-user\"]")?.checked ?? false;
        hint?.classList.toggle("hidden", !ban);

    }

    /**
     * ***************************************************************************
     * _updateReason - поле причины видно, когда выбран бан или мут.
     * @returns {void}
     * ***************************************************************************
     */
    _updateReason(): void {

        const reason = this.tpl?.querySelector<HTMLElement>("[data-reason]");
        const ban = this.tpl?.querySelector<HTMLInputElement>("input[name=\"ban-user\"]")?.checked ?? false;
        const mute = this.tpl?.querySelector<HTMLInputElement>("input[name=\"mute-user\"]")?.checked ?? false;
        if (!reason) return;

        // Пара hidden/flex из JS: hidden нельзя держать рядом с display-классом
        const visible = ban || mute;
        reason.classList.toggle("hidden", !visible);
        reason.classList.toggle("flex", visible);

    }

    /**
     * ***************************************************************************
     * _updateSubmitLabel - подпись кнопки: «Применить» в режиме участника и
     * при видимом блоке модерации, иначе — «Удалить».
     * @returns {void}
     * ***************************************************************************
     */
    _updateSubmitLabel(): void {

        // Режим участника: подтверждение всегда «Применить»
        if (this._isMemberMode()) {
            this.confirmButton.dom.textContent = t("forms.moderation_action.action_apply");
            return;
        }

        const moderation = this.tpl?.querySelector<HTMLElement>("[data-moderation]");
        const moderationVisible = moderation !== null && moderation !== undefined && !moderation.classList.contains("hidden");
        this.confirmButton.dom.textContent = moderationVisible
            ? t("forms.moderation_action.action_apply")
            : t("forms.moderation_action.action_delete");

    }

    /**
     * ***************************************************************************
     * _updateMuteBlock - показать/скрыть блок длительности мута по выбору
     * «Замутить участника».
     * @returns {void}
     * ***************************************************************************
     */
    _updateMuteBlock(): void {

        const block = this.tpl?.querySelector<HTMLElement>("[data-mute-duration]");
        const muteInput = this.tpl?.querySelector<HTMLInputElement>("input[name=\"mute-user\"]");

        if (!block || !muteInput) return;

        // Пара hidden/flex из JS: hidden нельзя держать рядом с display-классом
        block.classList.toggle("hidden", !muteInput.checked);
        block.classList.toggle("flex", muteInput.checked);

    }

    /**
     * ***************************************************************************
     * Обновить пояснение последствий мута по выбранной длительности.
     * ***************************************************************************
     */
    _updateMuteHint(): void {

        const hint = this.tpl?.querySelector<HTMLElement>("[data-mute-hint]");
        const duration = this.tpl?.querySelector<HTMLInputElement>("input[name=\"mute-duration\"]:checked")?.value ?? "1h";

        if (hint) hint.textContent = formatMuteHint(duration);

    }

    /**
     * ***************************************************************************
     * Шаблон содержимого по режиму и виду чата: в режиме участника — сразу
     * блок действий модерации; в режиме сообщения — блок выбора удаления
     * (личный диалог, группы и темы), блок действий модерации с мутом и
     * причиной (группы и темы) либо ничего (канал и избранное — удаление
     * без выбора).
     * @returns {string} - HTML содержимого диалога.
     * ***************************************************************************
     */
    _templateContent(): string {

        // Режим участника: блока удаления нет, действия модерации видны сразу
        if (this._isMemberMode()) return this._templateModeration(false);

        const kind = this.options.channelKind;
        const isChatLike = kind === "group" || kind === "topic" || kind === "meet_chat" || kind === "cast_chat";

        // Канал и избранное: без выбора — сообщение удаляется целиком для всех
        if (kind === "channel" || kind === "favorite") return "";

        // Блок удаления: взаимоисключающие режимы «у себя» / «для всех»
        // (один из них выбран всегда)
        const removeBlock = Toggle.cardGroup([
            { type: "card", name: "remove-mode", value: "self", checked: true, text: t("forms.moderation_action.remove_self") },
            { type: "card", name: "remove-mode", value: "all", text: t("forms.moderation_action.for_all") }
        ]);

        // Личный диалог — только выбор удаления
        if (!isChatLike) return removeBlock;

        // Группы и темы: ниже блока удаления — действия модерации по правам.
        // Модерация имеет смысл только с удалением «для всех» — при выборе
        // «у себя» блок скрывается
        return `

            <div class="flex flex-col gap-4">

                ${removeBlock}

                ${this._templateModeration(true)}

            </div>

        `;

    }

    /**
     * ***************************************************************************
     * Шаблон блока действий модерации: чистка сообщений автора, бан и мут
     * с длительностью и причиной по доступным правам. Без прав блок пуст.
     * @param {boolean} startHidden - Скрыть блок в момент открытия (режим
     * сообщения показывает его только при удалении «для всех»).
     * @returns {string} - HTML блока модерации.
     * ***************************************************************************
     */
    _templateModeration(startHidden: boolean): string {

        if (!this._hasModerationBlock()) return "";

        const rows: ToggleOptions[] = [];
        if (this.options.canClean) rows.push({ type: "checkbox-card", name: "clean-user", text: t("forms.moderation_action.clean_user") });
        if (this.options.canRestrict) rows.push({ type: "checkbox-card", name: "ban-user", text: t("forms.moderation_action.ban") });
        if (this.options.canRestrict) rows.push({ type: "checkbox-card", name: "mute-user", text: t("forms.moderation_action.mute") });

        return `

            <div data-moderation class="flex-col gap-3 ${startHidden ? "hidden" : "flex"}">

                ${Toggle.cardGroup(rows)}

                ${this.options.canRestrict ? `

                    <div data-ban-hint class="hidden text-sm text-secondary">${t("forms.moderation_action.hint_ban")}</div>

                    <div data-mute-duration class="flex-col gap-1.5 hidden">
                        ${Toggle.cardGroup([
                            { type: "card", name: "mute-duration", value: "1h", checked: true, text: t("forms.moderation_action.duration_1h") },
                            { type: "card", name: "mute-duration", value: "8h", text: t("forms.moderation_action.duration_8h") },
                            { type: "card", name: "mute-duration", value: "1d", text: t("forms.moderation_action.duration_1d") },
                            { type: "card", name: "mute-duration", value: "7d", text: t("forms.moderation_action.duration_7d") },
                            { type: "card", name: "mute-duration", value: "forever", text: t("forms.moderation_action.duration_forever") }
                        ])}
                        <div data-mute-hint class="text-sm text-secondary"></div>
                    </div>

                    <div data-reason class="flex-col gap-1.5 hidden">
                        <span class="text-sm text-secondary">${t("forms.moderation_action.reason_label")}</span>
                        ${Inputs.create({ name: "reason", placeholder: t("forms.moderation_action.reason_placeholder"), attributes: ["maxlength=255"] })}
                    </div>

                ` : ""}

            </div>

        `;

    }

    /**
     * ***************************************************************************
     * Шаблон диалога.
     * ***************************************************************************
     */
    _template(): HTMLElement | null {

        // invariant: корневой .cdm-modal входит в сам шаблон — querySelector
        // с текстовым HTML всегда находит его
        return new DOMParser().parseFromString(`

            <div class="cdm-modal moderation-action flex flex-col p-0 gap-0 ${CDM_MODAL_CLASSES()}">
                <div class="${CDM_MODAL_HEADER_CLASSES()}">
                    <span class="flex flex-row gap-2 items-center font-semibold text-lg">${this._isMemberMode() ? t("forms.moderation_action.title_member") : t("forms.moderation_action.title")}</span>
                    ${Buttons.transparent({ shape: "circle", attributes: ["action-close"], icon: "x" })}
                </div>
                <div class="${CDM_MODAL_CONTENT_CLASSES()}">
                    ${this._templateContent()}
                </div>
                <div class="${CDM_MODAL_FOOTER_CLASSES()}">
                    ${Buttons.create({
                        shape: "square",
                        attributes: ["action-close"],
                        classes: ["w-full"],
                        text: t("forms.moderation_action.action_cancel")
                    })}
                    <span data-confirm-slot></span>
                </div>
            </div>

        `, "text/html").querySelector<HTMLElement>(".cdm-modal");

    }

}
