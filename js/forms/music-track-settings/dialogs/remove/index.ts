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

// Импортируем i18n
import { t } from "../../../../utils/i18n/index.js";

/**
 * Настройки диалога подтверждения удаления трека.
 */
export interface RemoveMusicOptions {

    /** Куда вставить форму. */
    insertInto?: HTMLElement | null | undefined;

}

/**
 * Данные диалога подтверждения удаления трека.
 */
export interface RemoveMusicData {

    /** Id трека. */
    trackId: string;

    /** Настройки формы. */
    options?: RemoveMusicOptions;

    /** Callback, вызываемый с флагом подтверждения. */
    callback: (confirmed: boolean) => void;

}

/** Form. */
export class RemoveMusic {


    // Переменные формы
    trackId: string;
    callback: (confirmed: boolean) => void;

    // Каркас: шаблон, модалка, контент и instance скролла
    options: RemoveMusicOptions;
    tpl: HTMLElement | null;
    modal: Overlay | null;
    content: HTMLElement | null;
    osListScrollInstance: OverlayScrollbars | null;

    /**
     * ***************************************************************************
     * Диалог подтверждения удаления трека.
     * @param data - Данные.
     * @param data.trackId - Id трека.
     * @param data.options - Настройки формы.
     * @param data.options.insertInto - Куда вставить форму.
     * @param data.callback - Callback.
     * ***************************************************************************
     */
    constructor(data: RemoveMusicData) {

        // Если не передан trackId
        if (!data?.trackId) throw new Error("Не передан: trackId");

        // Поиск открытой формы настроек трека
        const insertInto = FormsRegistry.get(`music-track-settings:${data.trackId}`)?.content || null;

        // Устанавливаем настройки
        this.options = {
            insertInto: insertInto || data.options?.insertInto,
            ...data?.options
        };

        // Переменные формы
        this.tpl = null;
        this.modal = null;
        this.content = null;
        this.osListScrollInstance = null;

        // Переменные формы
        this.trackId = data.trackId;
        this.callback = data.callback;

        // Проверяем, существует ли уже экземпляр
        const opened = FormsRegistry.getOwner<RemoveMusic>(`music-track-settings-dialogs-remove:${data.trackId}`);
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

            // Шаблон формы
            this.tpl = this._template();

            // Форма
            this.modal = new Overlay(this.tpl, {
                type: "modal",
                owner: this,
                id: `music-track-settings-dialogs-remove:${this.trackId}`,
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
            const headerClose = this.tpl.querySelector(":scope >.header [action-close]");
            headerClose?.addEventListener("click", () => this.modal?.close());

            // Удалить
            const remove = this.tpl.querySelector(":scope >.footer [action-remove]");
            remove?.addEventListener("click", () => this.callback(true));

            // Отмена
            const close = this.tpl.querySelector(":scope >.footer [action-close]");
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

            // Инициализируем скролл (скролл-контейнер входит в шаблон)
            if (content) {
                this.osListScrollInstance = OverlayScrollbars(content, {
                    scrollbars: { autoHide: "scroll" }, overflow: { x: "hidden", y: "scroll" }
                });
            }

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

            <div class="cdm-modal music-remove-confirm flex flex-col p-0 gap-0 ${CDM_MODAL_CLASSES()}">
                <div class="${CDM_MODAL_HEADER_CLASSES()}">
                    <span class="flex flex-row gap-2 items-center font-semibold text-lg">${t("forms.music_track_settings.dialogs.remove.title")}</span>
                    ${Buttons.transparent({ shape: "circle", attributes: ["action-close"], icon: "x" })}
                </div>
                 <div class="${CDM_MODAL_CONTENT_CLASSES()}">

                        <span class="text-secondary text-sm">${t("forms.music_track_settings.dialogs.remove.description")}</span>

                </div>
                <div class="${CDM_MODAL_FOOTER_CLASSES()}">
                    ${Buttons.create({ attributes: ["action-close"], classes: ["w-full"], text: t("forms.music_track_settings.dialogs.remove.action_close") })}
                    ${Buttons.danger({ attributes: ["action-remove"], classes: ["w-full"], text: t("forms.music_track_settings.dialogs.remove.action_remove") })}
                </div>
            </div>

        `, "text/html").querySelector<HTMLElement>(".cdm-modal")!;

    }

}
