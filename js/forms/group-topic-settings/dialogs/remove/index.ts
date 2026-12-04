// Импортируем сторонние пакеты
import { FormsRegistry } from "../../../../core/managers/forms_registry.js";
import { OverlayScrollbars } from "overlayscrollbars";

// Импортируем config
import { CDM_MODAL_CLASSES, CDM_MODAL_CONTENT_CLASSES, CDM_MODAL_FOOTER_CLASSES, CDM_MODAL_HEADER_CLASSES } from "../../../../config/constants.js";

// Импортируем utils
import { Logger } from "../../../../utils/logs/logger.js";

// Импортируем components
import { Overlay } from "../../../../components/overlay/index.js";
import { Buttons } from "../../../../components/buttons.js";

// Импортируем handlers
import { confirmHandler } from "./handlers/confirm.js";

// Импортируем forms
import { t } from "../../../../utils/i18n/index.js";

/**
 * Настройки диалога подтверждения удаления темы.
 */
export interface RemoveGroupTopicOptions {

    /** Куда вставить форму. */
    insertInto?: HTMLElement | null | undefined;

}

/**
 * Данные диалога подтверждения удаления темы.
 */
export interface RemoveGroupTopicData {

    /** Id темы. */
    channelId: string;

    /** Название темы (показывается в предупреждении). */
    topicName?: string | null;

    /** Id родительской группы (для возврата в «Общий» чат). */
    parentChannelId?: string | null;

    /** Настройки формы. */
    options?: RemoveGroupTopicOptions;

    /** Callback после удаления темы. */
    callback?: ((confirmed: boolean) => void) | null;

}

/** Form. */
export class RemoveGroupTopic {


    // Переменные формы
    channelId: string;
    topicName: string | null;
    parentChannelId: string | null;
    callback: ((confirmed: boolean) => void) | null;
    confirmButton: Buttons;
    isApplying: boolean;

    // Каркас: шаблон, модалка, контент и instance скролла
    options: RemoveGroupTopicOptions;
    tpl: HTMLElement | null;
    modal: Overlay | null;
    content: HTMLElement | null;
    osListScrollInstance: OverlayScrollbars | null;

    /**
     * ***************************************************************************
     * Диалог подтверждения удаления темы: предупреждает, что все сообщения
     * темы будут удалены безвозвратно.
     * @param data - Данные.
     * @param data.channelId - Id темы.
     * @param data.topicName - Название темы (показывается в предупреждении).
     * @param data.parentChannelId - Id родительской группы.
     * @param data.options - Настройки формы.
     * @param data.options.insertInto - Куда вставить форму.
     * @param data.callback - Callback после удаления темы.
     * ***************************************************************************
     */
    constructor(data: RemoveGroupTopicData) {

        // Если не передан channelId
        if (!data?.channelId) throw new Error("Не передан: channelId");

        // Поиск открытой формы настроек темы
        let insertInto = FormsRegistry.get(`group-topic-settings:${data.channelId}`)?.content || null;

        // Устанавливаем настройки
        this.options = {
            insertInto: insertInto || data.options?.insertInto,
            ...data?.options
        }

        // Переменные формы
        this.tpl = null;
        this.modal = null;
        this.content = null;
        this.osListScrollInstance = null; // overlayScroll instance

        // Переменные формы
        this.channelId = data.channelId;
        this.topicName = data.topicName ?? null;
        this.parentChannelId = data.parentChannelId ?? null;
        this.callback = data.callback ?? null;

        // Кнопка подтверждения создаётся экземпляром — на неё вешается лоадер
        this.confirmButton = Buttons.danger({
            shape: "square",
            attributes: ["action-remove"],
            classes: ["w-full"],
            text: t("forms.group_topic_settings.dialogs.remove.action_remove")
        });

        // Идёт ли удаление темы (защита от повторного нажатия)
        this.isApplying = false;

        // Проверяем, существует ли уже экземпляр
        const opened = FormsRegistry.getOwner<RemoveGroupTopic>(`group-topic-settings-dialogs-remove:${data.channelId}`);
        if (opened) return opened;

        // Сохраняем ссылку на текущий экземпляр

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

            // Форма
            this.modal = new Overlay(this.tpl, {
                type: "modal",
                owner: this,
                id: `group-topic-settings-dialogs-remove:${this.channelId}`,
                insertInto: this.options.insertInto,
                closeOnEsc: true,
                closeOnOverlay: true,
                onBeforeOpen: async () => await this._onBeforeOpen(),
                onOpen: async () => await this._onOpen(),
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

            // Закрыть из шапки
            let headerClose = this.tpl.querySelector(":scope >.header [action-close]");
            headerClose?.addEventListener("click", () => this.modal?.close());

            // Удалить (лоадер вешает обработчик на кнопку)
            this.confirmButton.dom.addEventListener("click", () => confirmHandler(this));

            // Отмена
            let close = this.tpl.querySelector(":scope >.footer [action-close]");
            close?.addEventListener("click", () => this.modal?.close());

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
            const content = this.tpl.querySelector<HTMLElement>(":scope >.content");
            this.content = content;

            // Предупреждение называет тему: удаление касается именно её
            // (текст — через textContent, имя темы не попадает в разметку)
            const description = this.tpl.querySelector<HTMLElement>(":scope >.content [data-description]");
            if (description) {
                description.textContent = this.topicName
                    ? t("forms.group_topic_settings.dialogs.remove.description", { name: this.topicName })
                    : t("forms.group_topic_settings.dialogs.remove.description_no_name");
            }

            // Инициализируем скролл (скролл-контейнер входит в шаблон)
            if (content) {
                this.osListScrollInstance = OverlayScrollbars(content, {
                    scrollbars: { autoHide: "scroll" }, overflow: { x: "hidden", y: "scroll" }
                });
            }

            // Кнопка подтверждения подменяет слот шаблона (лоадер — на ней)
            this.tpl.querySelector("[data-confirm-slot]")?.replaceWith(this.confirmButton.dom);

        } catch (error) {
            Logger.error(error);
        }

    }

    /**
     * ***************************************************************************
     * Форма открылась.
     * ***************************************************************************
     */
    async _onOpen(): Promise<void> {

        // Устанавливаем обработчики
        this._handlers();

    }

    /**
     * ***************************************************************************
     * Действия при закрытии формы.
     * ***************************************************************************
     */
    _onBeforeClose(): void {


    }

    /**
     * ***************************************************************************
     * Шаблон формы.
     * ***************************************************************************
     */
    _template(): HTMLElement {

        // invariant: корневой .cdm-modal входит в сам шаблон — querySelector
        // с текстовым HTML всегда находит его
        return new DOMParser().parseFromString(`

            <div class="cdm-modal group-topic-remove-confirm flex flex-col p-0 gap-0 ${CDM_MODAL_CLASSES()}">
                <div class="${CDM_MODAL_HEADER_CLASSES()}">
                    <span class="flex flex-row gap-2 items-center font-semibold text-lg">${t("forms.group_topic_settings.dialogs.remove.title")}</span>
                    ${Buttons.transparent({ shape: "circle", attributes: ["action-close"], icon: "x" })}
                </div>
                 <div class="${CDM_MODAL_CONTENT_CLASSES()}">

                        <span data-description class="text-secondary text-sm"></span>

                </div>
                <div class="${CDM_MODAL_FOOTER_CLASSES()}">
                    ${Buttons.create({ attributes: ["action-close"], classes: ["w-full"], text: t("forms.group_topic_settings.dialogs.remove.action_close") })}
                    <div data-confirm-slot></div>
                </div>
            </div>

        `, "text/html").querySelector<HTMLElement>(".cdm-modal")!;

    }

}
