// Импортируем сторонние пакеты
import { OverlayScrollbars } from "overlayscrollbars";

// Импортируем config
import { CDM_FORM_CLASSES, CDM_FORM_HEADER_CLASSES, CDM_FORM_CONTENT_CLASSES, CDM_FORM_SECTION_CLASSES } from "../../config/constants.js";

// Импортируем utils
import { Logger } from "../../utils/logs/logger.js";
import { FormsRegistry } from "../../core/managers/forms_registry.js";
import { Icons } from "../../utils/icons.js";

// Импортируем components
import { Overlay } from "../../components/overlay/index.js";
import { Avatars } from "../../components/avatars.js";
import { Buttons } from "../../components/buttons.js";
import { Inputs } from "../../components/inputs.js";
import { Toggle } from "../../components/toggle.js";

// Импортируем handlers
import { saveHandler } from "./handlers/save.js";
import { avatarContextMenuHandler } from "./handlers/avatar_menu.js";
import { switchIsPublicHandler } from "./handlers/switch-is-public.js";
import { removeHandler } from "./handlers/remove.js";

// Импортируем requests
import { getSettingsRequest } from "./requests/get_settings.js";

// Импортируем forms
import { ChannelManageInvites } from "../channel-manage-invites/index.js";
import { GroupSettingLink } from "../group-setting-link/index.js";
import { GroupTopicsManager } from "../group-topics-manager/index.js";
import { GroupModeratorsManager } from "../group-moderators-manager/index.js";
import { GroupModerationLog } from "../group-moderation-log/index.js";

// Импортируем shared
import { applySettingsAccess } from "./functions/settings_access.js";

// Импортируем типы
import type { GroupSettingsRecord } from "./types.js";
import { t } from "../../utils/i18n/index.js";

/**
 * Данные формы настроек группы.
 */
export interface GroupSettingsData {

    /** Id канала. */
    channelId: string;

    /** Настройки формы. */
    options?: GroupSettingsOptions;

}

/**
 * Настройки формы настроек группы.
 */
export interface GroupSettingsOptions {

    /** Куда вставить форму. */
    insertInto?: HTMLElement | null;

}

/** Form. */
export class GroupSettings {

    // Переменные формы
    channelId: string;
    settings: GroupSettingsRecord | null;
    avatar: Avatars | null;

    // Каркас: шаблон, модалка, контент и instance скролла
    options: GroupSettingsOptions;
    tpl: HTMLElement | null;
    modal: Overlay | null;
    content: HTMLElement | null;
    osListScrollInstance: OverlayScrollbars | null;

    /**
     * ***************************************************************************
     * Форма настроек группы.
     * @param data - Данные.
     * @param data.channelId - Id канала.
     * @param data.options - Настройки формы.
     * @param data.options.insertInto - Куда вставить форму.
     * ***************************************************************************
     */
    constructor(data: GroupSettingsData) {

        // Если не передан channelId
        if (!data?.channelId) throw new Error("Не передан: channelId");

        // Точка монтирования — контент открытого профиля канала
        let insertInto = FormsRegistry.get(`channel-profile:${data.channelId}`)?.content ?? null;

        // Устанавливаем настройки
        this.options = {
            insertInto,
            ...data?.options
        }

        // Переменные формы
        this.tpl = null;
        this.modal = null;
        this.content = null;
        this.osListScrollInstance = null; // overlayScroll instance

        // Переменные формы
        this.channelId = data.channelId;
        this.settings = null;
        this.avatar = null;

        // Получаем instance
        let instance = FormsRegistry.getOwner<GroupSettings>(`group-settings:${data.channelId}`);
        if (instance) return instance;

        // Регистрируем этот экземпляр формы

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

            // Шаблон формы
            this.tpl = this._template();

            // Без шаблона открывать форму не из чего
            if (!this.tpl) return;

            // Форма
            this.modal = new Overlay(this.tpl, {
                type: "form",
                owner: this,
                id: `group-settings:${this.channelId}`,
                placement: "stack",
                parent: FormsRegistry.getByContent(this.options.insertInto ?? null)?.id ?? null,
                url: `?group-settings=${this.channelId}`,
                insertInto: this.options.insertInto,
                closeOnEsc: false,
                closeOnOverlay: false,
                onBeforeOpen: async () => await this._onBeforeOpen(),
                onOpen: () => this._onOpen(),
                onBeforeClose: () => this._onBeforeClose()
            });

            // Открываем форму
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

            // Закрыть
            let close = this.tpl.querySelector(":scope >.header [action-close]");
            close?.addEventListener("click", () => this.modal?.close());

            // Сохранить
            let save = this.tpl.querySelector(":scope >.header [action-save]");
            save?.addEventListener("click", () => saveHandler(this));

            // Контекстное меню аватара
            let avatarContextMenu = this.tpl.querySelector(":scope >.content [action-choose-photo]");
            avatarContextMenu?.addEventListener("click", (event) => avatarContextMenuHandler(event, this));

            // Ссылка
            let link = this.tpl.querySelector(":scope >.content [action-set-link]");
            link?.addEventListener("click", () => {
                // Настройки загружаются до открытия формы; пустая ссылка
                // нормализуется, чтобы в диалог не «утек» null/undefined
                const settings = this.settings;
                if (settings) new GroupSettingLink({ channelId: this.channelId, link: settings.link ?? "" });
            });

            // Переключение публичности
            let switchIsPublic = this.tpl.querySelector(`:scope >.content [name="is-public"]`);
            switchIsPublic?.addEventListener("change", () => switchIsPublicHandler(this));

            // Управление приглашениями
            let manageInvites = this.tpl.querySelector(":scope >.content [action-manage-invites]");
            manageInvites?.addEventListener("click", () => new ChannelManageInvites({ channelId: this.channelId }));

            // Управление темами группы
            let manageTopics = this.tpl.querySelector(":scope >.content [action-topic-manager]");
            manageTopics?.addEventListener("click", () => new GroupTopicsManager({ channelId: this.channelId }));

            // Управление модераторами группы
            let manageModerators = this.tpl.querySelector(":scope >.content [action-moderator-manager]");
            manageModerators?.addEventListener("click", () => new GroupModeratorsManager({ channelId: this.channelId }));

            // Журнал модерации группы
            let moderationLog = this.tpl.querySelector(":scope >.content [action-moderation-log]");
            moderationLog?.addEventListener("click", () => new GroupModerationLog({ channelId: this.channelId, name: this.settings?.name ?? undefined }));

            // Полное удаление
            let remove = this.tpl.querySelector(":scope >.content [action-remove]");
            remove?.addEventListener("click", () => removeHandler(this));

        } catch (error) {
            Logger.error(error);
        }

    }

    /**
     * ***************************************************************************
     * Настройка формы.
     * ***************************************************************************
     */
    async _onBeforeOpen(): Promise<void> {

        try {

            // Элементы заполняются из шаблона — без него нечего настраивать
            if (!this.tpl) return;

            // Устанавливаем элементы
            this.content = this.tpl.querySelector(":scope >.content");

            // Инициализируем скролл
            const content = this.content;
            if (content) {
                this.osListScrollInstance = OverlayScrollbars(content, {
                    scrollbars: { autoHide: "scroll" }, overflow: { x: "hidden", y: "scroll" }
                });
            }

            // Запрос
            let response = await getSettingsRequest({ channel_id: this.channelId });
            if (!response.data) throw new Error("Не смогли загрузить настройки канала");

            // Активируем переключатели
            Toggle.hydrate(this.tpl);

            // Обновляем форму
            this.update(response.data);

        } catch (error) {
            Logger.error(error);
        }

    }

    /**
     * ***************************************************************************
     * Форма открылась.
     * ***************************************************************************
     */
    _onOpen(): void {

        this._handlers();

    }

    /**
     * ***************************************************************************
     * Обновляем данные формы
     * @param data - Настройки группы.
     * ***************************************************************************
     */
    update(data: GroupSettingsRecord): void {

        // Записываем данные
        this.settings = data;

        // Без шаблона заполнять нечего
        if (!this.tpl) return;

        // Режим доступа: модератор с правом редактирования видит только
        // название, описание и аватар
        applySettingsAccess(this.tpl, data);

        // Устанавливаем элементы
        let avatar = this.tpl.querySelector<HTMLElement>(":scope >.content .cdm-avatar");
        let name = this.tpl.querySelector<HTMLInputElement>(`:scope >.content [name="name"]`);
        let about = this.tpl.querySelector<HTMLInputElement>(`:scope >.content [name="about"]`);
        let link = this.tpl.querySelector(`:scope >.content [action-set-link]`);
        let isPublic = this.tpl.querySelector<HTMLInputElement>(`:scope >.content [name="is-public"]`);
        let isPosting = this.tpl.querySelector<HTMLInputElement>(`:scope >.content [name="is-posting"]`);

        // Поля обязаны входить в шаблон — иначе заполнять нечего
        if (!name || !about || !link || !isPublic || !isPosting) return;

        // Аватар
        this.avatar = Avatars.create({
            element: avatar,
            id: data.id,
            name: data.name,
            image: data.avatar,
            size: "3xl",
            wrapClasses: ["rounded-xl"]
        });

        // Записываем данные (about опционален — нормализуем, чтобы в поле
        // не «утекало» undefined/null)
        name.value = data.name;
        about.value = data.about ?? "";
        link.textContent = data.link || t("forms.group_settings.not_select");

        // Приватность
        if (data.visibility === "public") {
            isPublic.click();
            switchIsPublicHandler(this);
        }

        // Кто может публиковать: кликаем карточку с нужным значением
        const isPostingValue = this.tpl.querySelector<HTMLInputElement>(`:scope >.content [name="is-posting"][value="${data.posting_mode === 'all'}"]`);
        isPostingValue?.click();

    }

    /**
     * ***************************************************************************
     * Действия при закрытии формы.
     * ***************************************************************************
     */
    _onBeforeClose(): void {

        // Удаляем экземпляр формы из реестра

    }

    /**
     * ***************************************************************************
     * Шаблон формы.
     * ***************************************************************************
     */
    _template(): HTMLElement | null {

        return new DOMParser().parseFromString(`

            <div class="cdm-form group-settings flex flex-col gap-0 ${CDM_FORM_CLASSES()} w-full">
                <div class="header flex flex-row gap-2 p-2 items-center justify-between ${CDM_FORM_HEADER_CLASSES()}">
                    ${Buttons.transparent({ shape: "circle", attributes: ["action-close"], icon: "ArrowLeft" })}
                    ${Buttons.transparent({ shape: "circle", attributes: ["action-save"], icon: "device-floppy" })}
                </div>
                 <div class="content w-full h-full flex ${CDM_FORM_CONTENT_CLASSES()}">

                    <div class="flex flex-col gap-3 p-3 max-w-[var(--form-max-content-width)] m-auto w-full">

                        <div class="flex flex-col gap-2xl p-3 py-4 items-center self-center relative">
                            <div class="cdm-avatar relative"></div>
                            ${Buttons.primary({ shape: "circle", attributes: ["action-choose-photo"], classes: ["absolute", "z-1", "bottom-[0.5rem]", "right-[0.5rem]"], icon: "Camera" })}
                        </div>

                        <div class="flex flex-col gap-3 ${CDM_FORM_SECTION_CLASSES()}">
                            <span class="flex flex-row gap-2 items-center font-semibold">
                                <span class="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]">
                                    ${Icons.icon("label", { settings: { size: 20 } })?.outerHTML ?? ""}
                                </span>
                                ${t("forms.group_settings.name")}
                            </span>
                            ${Inputs.create({ placeholder: t("forms.group_settings.name"), name: "name", attributes: ["required"] })}
                        </div>

                        <div class="flex flex-col gap-3 ${CDM_FORM_SECTION_CLASSES()}">
                            <span class="flex flex-row gap-2 items-center font-semibold">
                                <span class="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]">
                                    ${Icons.icon("message-circle", { settings: { size: 20 } })?.outerHTML ?? ""}
                                </span>
                                ${t("forms.group_settings.about")}
                            </span>
                            ${Inputs.textarea({ placeholder: t("forms.group_settings.about"), name: "about", rows: 4 })}
                        </div>

                        <div data-owner-only class="flex flex-col gap-3 ${CDM_FORM_SECTION_CLASSES()}">
                            <span class="flex flex-row gap-2 items-center font-semibold">
                                <span class="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]">
                                    ${Icons.icon("link", { settings: { size: 20 } })?.outerHTML ?? ""}
                                </span>
                                ${t("forms.group_settings.link")}
                            </span>
                            ${Buttons.create({ attributes: ["action-set-link"], text: t("forms.group_settings.not_select") })}
                        </div>

                        <div data-owner-only class="flex flex-col gap-3 ${CDM_FORM_SECTION_CLASSES()}">
                            <span class="flex flex-row gap-2 items-center font-semibold">
                                <span class="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]">
                                    ${Icons.icon("world", { settings: { size: 20 } })?.outerHTML ?? ""}
                                </span>
                                ${t("forms.group_settings.type")}
                            </span>
                            <span class="text-sm text-secondary">${t("forms.group_settings.type_desc")}</span>
                            ${Toggle.switch({
            name: "is-public",
            checked: false,
            toggleText: {
                on: t("forms.group_settings.opened"),
                off: t("forms.group_settings.closed")
            }
        })}
                        </div>

                        <div data-owner-only class="flex flex-col gap-3 ${CDM_FORM_SECTION_CLASSES()}">
                            <span class="flex flex-row gap-2 items-center font-semibold">
                                <span class="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]">
                                    ${Icons.icon("pencil", { settings: { size: 20 } })?.outerHTML ?? ""}
                                </span>
                                ${t("forms.group_settings.can_posting")}
                            </span>
                            <span class="text-sm text-secondary">${t("forms.group_settings.can_posting_desc")}</span>
                            ${Toggle.cardGroup([
            { name: "is-posting", value: "true", checked: false, text: t("forms.group_settings.all_posting"), description: t("forms.group_settings.posting_all_desc") },
            { name: "is-posting", value: "false", checked: true, text: t("forms.group_settings.admin_posting"), description: t("forms.group_settings.posting_admin_desc") }
        ])}
                        </div>

                        <div data-invites data-owner-only class="flex flex-col gap-3 ${CDM_FORM_SECTION_CLASSES()}">
                            <span class="flex flex-row gap-2 items-center font-semibold">
                                <span class="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]">
                                    ${Icons.icon("user-plus", { settings: { size: 20 } })?.outerHTML ?? ""}
                                </span>
                                ${t("forms.group_settings.invites")}
                            </span>
                            <span class="text-sm text-secondary">${t("forms.group_settings.invites_desc")}</span>
                            ${Buttons.create({ attributes: ["action-manage-invites"], text: t("forms.group_settings.invites") })}
                        </div>

                        <div data-manage-topics class="flex flex-col gap-3 ${CDM_FORM_SECTION_CLASSES()}">
                            <span class="flex flex-row gap-2 items-center font-semibold">
                                <span class="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]">
                                    ${Icons.icon("folder", { settings: { size: 20 } })?.outerHTML ?? ""}
                                </span>
                                ${t("forms.group_settings.topic_manager")}
                            </span>
                            ${Buttons.create({ attributes: ["action-topic-manager"], text: t("forms.group_settings.topic_manager") })}
                        </div>

                        <div data-owner-only class="flex flex-col gap-3 ${CDM_FORM_SECTION_CLASSES()}">
                            <span class="flex flex-row gap-2 items-center font-semibold">
                                <span class="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]">
                                    ${Icons.icon("user-shield", { settings: { size: 20 } })?.outerHTML ?? ""}
                                </span>
                                ${t("forms.group_settings.moderators_manager")}
                            </span>
                            <span class="text-sm text-secondary">${t("forms.group_settings.moderators_manager_desc")}</span>
                            ${Buttons.create({ attributes: ["action-moderator-manager"], text: t("forms.group_settings.moderators_manager") })}
                        </div>

                        <div data-moderation-log class="flex flex-col gap-3 ${CDM_FORM_SECTION_CLASSES()}">
                            <span class="flex flex-row gap-2 items-center font-semibold">
                                <span class="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]">
                                    ${Icons.icon("history", { settings: { size: 20 } })?.outerHTML ?? ""}
                                </span>
                                ${t("forms.group_settings.moderation_log")}
                            </span>
                            <span class="text-sm text-secondary">${t("forms.group_settings.moderation_log_desc")}</span>
                            ${Buttons.create({ attributes: ["action-moderation-log"], text: t("forms.group_settings.moderation_log") })}
                        </div>

                        <div data-invites data-owner-only class="flex flex-col gap-3 ${CDM_FORM_SECTION_CLASSES()}">
                            <span class="flex flex-row gap-2 items-center font-semibold">
                                <span class="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]">
                                    ${Icons.icon("trash", { settings: { size: 20 } })?.outerHTML ?? ""}
                                </span>
                                ${t("forms.group_settings.remove")}
                            </span>
                            <span class="text-sm text-secondary">${t("forms.group_settings.remove_desc")}</span>
                            ${Buttons.danger({ attributes: ["action-remove"], text: t("forms.group_settings.remove") })}
                        </div>

                    </div>

                </div>
            </div>

        `, "text/html").querySelector<HTMLElement>(".cdm-form");

    }

}
