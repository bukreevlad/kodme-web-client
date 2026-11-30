// Импортируем config
import { FormsRegistry } from "../../../../core/managers/forms_registry.js";
import { CDM_MODAL_CLASSES, CDM_MODAL_CONTENT_CLASSES, CDM_MODAL_FOOTER_CLASSES, CDM_MODAL_HEADER_CLASSES } from "../../../../config/constants.js";

// Импортируем utils
import { Logger } from "../../../../utils/logs/logger.js";

// Импортируем components
import { Overlay } from "../../../../components/overlay/index.js";
import { Buttons } from "../../../../components/buttons.js";

import { t } from "../../../../utils/i18n/index.js";

/**
 * Настройки диалога подтверждения (подписи диалог берёт сам из локали).
 */
export interface ConfirmDeviceDialogOptions {

    /** Какие подписи показать: удаление одной сессии или всех остальных. */
    scenario?: "remove" | "remove_all";

    /** Куда вставить диалог. */
    insertInto?: HTMLElement | null | undefined;

    /** Callback подтверждения (true/false). */
    callback?: ((response: boolean) => void) | null;

}

/** Form. */
export class ConfirmDeviceDialog {


    /** Настройки диалога. */
    options: Required<ConfirmDeviceDialogOptions>;

    /** Шаблон диалога. */
    tpl: HTMLElement | null = null;

    /** Модальное окно диалога. */
    modal: Overlay | null = null;

    /**
     * ***************************************************************************
     * Диалог подтверждения действия с сессиями: подписи берёт сам из локали.
     * @param data - Данные.
     * @param data.scenario - Какие подписи показать (remove — одна сессия,
     *   remove_all — все остальные).
     * @param data.insertInto - Куда вставить диалог.
     * @param data.callback - Callback подтверждения (true/false).
     * ***************************************************************************
     */
    constructor({
        scenario = "remove",
        insertInto = null,
        callback = null
    }: ConfirmDeviceDialogOptions) {

        // Устанавливаем настройки
        this.options = {
            scenario,
            insertInto,
            callback
        };

        // Проверяем, существует ли уже экземпляр
        const opened = FormsRegistry.getOwner<ConfirmDeviceDialog>("user-setting-devices-dialogs-confirm");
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

            // Модальное окно
            this.modal = new Overlay(this.tpl, {
                type: "modal",
                owner: this,
                id: "user-setting-devices-dialogs-confirm",
                insertInto: this.options.insertInto,
                closeOnEsc: true,
                closeOnOverlay: true,
                onOpen: () => this._handlers(),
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

            // Закрыть из шапки
            let headerClose = this.tpl?.querySelector(":scope >.header [action-close]");
            headerClose?.addEventListener("click", () => this.modal?.close());

            // Подтвердить действие
            let remove = this.tpl?.querySelector(":scope >.footer [action-remove]");
            remove?.addEventListener("click", () => this.options.callback?.(true));

            // Отмена
            let close = this.tpl?.querySelector(":scope >.footer [action-close]");
            close?.addEventListener("click", () => this.modal?.close());

        } catch (error) {
            Logger.error(error);
        }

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
     * Шаблон диалога.
     * ***************************************************************************
     */
    _template(): HTMLElement {

        // Подписи сценария: удаление одной сессии или всех остальных
        let title = "";
        let description = "";
        let actionClose = "";
        let actionRemove = "";

        if (this.options.scenario === "remove_all") {
            title = t("forms.user_setting_devices.dialogs.remove_all.title");
            description = t("forms.user_setting_devices.dialogs.remove_all.description");
            actionClose = t("forms.user_setting_devices.dialogs.remove_all.action_close");
            actionRemove = t("forms.user_setting_devices.dialogs.remove_all.action_remove");
        } else {
            title = t("forms.user_setting_devices.dialogs.remove.title");
            description = t("forms.user_setting_devices.dialogs.remove.description");
            actionClose = t("forms.user_setting_devices.dialogs.remove.action_close");
            actionRemove = t("forms.user_setting_devices.dialogs.remove.action_remove");
        }

        return new DOMParser().parseFromString(`

            <div class="cdm-modal user-device-confirm flex flex-col p-0 gap-0 ${CDM_MODAL_CLASSES()}">
                <div class="${CDM_MODAL_HEADER_CLASSES()}">
                    <span class="flex flex-row gap-2 items-center font-semibold text-base">${title}</span>
                    ${Buttons.transparent({ shape: "circle", attributes: ["action-close"], icon: "x" })}
                </div>
                <div class="${CDM_MODAL_CONTENT_CLASSES()}">
                    <span class="text-secondary text-sm">${description}</span>
                </div>
                <div class="${CDM_MODAL_FOOTER_CLASSES()}">
                    ${Buttons.create({ attributes: ["action-close"], classes: ["w-full"], text: actionClose })}
                    ${Buttons.danger({ attributes: ["action-remove"], classes: ["w-full"], text: actionRemove })}
                </div>
            </div>

        `, "text/html").querySelector<HTMLElement>(".cdm-modal")!;

    }

}
