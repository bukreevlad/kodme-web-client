// Импортируем сторонние пакеты
import { OverlayScrollbars } from "overlayscrollbars";

// Импортируем config
import { FormsRegistry } from "../../core/managers/forms_registry.js";
import { CDM_FORM_CLASSES, CDM_FORM_HEADER_CLASSES, CDM_FORM_CONTENT_CLASSES, CDM_FORM_SECTION_CLASSES } from "../../config/constants.js";
import { resolveStoredThemeColors } from "../../config/theme_presets.js";

// Импортируем utils
import { Logger } from "../../utils/logs/logger.js";
import { Icons } from "../../utils/icons.js";

// Импортируем components
import { Overlay } from "../../components/overlay/index.js";
import { Buttons } from "../../components/buttons.js";
import { Inputs } from "../../components/inputs.js";
import { Toggle } from "../../components/toggle.js";
import { ColorPicker } from "../../components/color_picker.js";

// Импортируем handlers
import { saveHandler } from "./handlers/save.js";

// Импортируем requests
import { getThemeInfoRequest } from "./requests/get_theme_info.js";

// Импортируем типы
import type { ThemeInfo } from "./requests/get_theme_info.js";
import { t } from "../../utils/i18n/index.js";

/**
 * Настройки формы редактирования темы.
 */
export interface ThemeEditOptions {

    /** Куда вставить форму. */
    insertInto?: HTMLElement | null;

}

/**
 * Данные конструктора формы.
 */
export interface ThemeEditData {

    /** Id темы. */
    themeId: string;

    /** Настройки формы. */
    options?: ThemeEditOptions;

}

/** Form. */
export class ThemeEdit {

    /** Настройки формы. */
    options: ThemeEditOptions;

    /** Шаблон формы. */
    tpl: HTMLElement | null = null;

    /** Модальное окно формы. */
    modal: Overlay | null = null;

    /** Id темы. */
    themeId: string;

    /** Данные темы (ответ "[theme]: get info"). */
    theme: ThemeInfo | null = null;

    /** Контент формы. */
    content: HTMLElement | null = null;

    /** Инстанс OverlayScrollbars контента. */
    osListScrollInstance: OverlayScrollbars | null = null;

    /**
     * ***************************************************************************
     * Форма.
     * @param data - Данные.
     * @param data.themeId - Id темы.
     * @param data.options - Настройки формы.
     * @param data.options.insertInto - Куда вставить форму.
     * ***************************************************************************
     */
    constructor(data: ThemeEditData) {

        // Если не передан themeId
        if (!data?.themeId) throw new Error("Не передан: themeId");

        // Устанавливаем настройки
        this.options = {
            insertInto: document.querySelector<HTMLElement>(".cdm-form.home .middle >.form-container"),
            ...data?.options
        }

        // Переменные формы
        this.themeId = data.themeId;

        // Получаем instance
        let instance = FormsRegistry.getOwner<ThemeEdit>(`theme-edit:${data.themeId}`);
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

            // Форма
            this.modal = new Overlay(this.tpl, {
                type: "form",
                owner: this,
                id: `theme-edit:${this.themeId}`,
                url: `?theme-edit=${this.themeId}`,
                insertInto: this.options.insertInto,
                closeOnEsc: false,
                closeOnOverlay: false,
                onBeforeOpen: async () => await this._onBeforeOpen(),
                onOpen: () => this._onOpen(),
                onBeforeClose: () => this._onBeforeClose(),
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
            this.content = this.tpl.querySelector<HTMLElement>(":scope >.content");

            // Инициализируем скролл (скролл-контейнер входит в шаблон)
            const content = this.content;
            if (content) {
                this.osListScrollInstance = OverlayScrollbars(content, {
                    scrollbars: { autoHide: "scroll" }, overflow: { x: "hidden", y: "scroll" }
                });
            }

            // Активируем пикеры цветов темы
            ColorPicker.hydrate(this.tpl);

            // Активируем переключатели
            Toggle.hydrate(this.tpl);

            // Получаем тему
            let response = await getThemeInfoRequest({
                theme_id: this.themeId
            });

            // Записываем данные
            this.theme = response.data;

            // Обновляем форму
            this._update(this.theme);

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
     * Обновляем данные формы.
     * ***************************************************************************
     */
    _update(data: ThemeInfo): void {

        // Элементы заполняются из шаблона — без него нечего обновлять
        if (!this.tpl) return;

        // Устанавливаем элементы
        let name = this.tpl.querySelector<HTMLInputElement>(`:scope >.content [name="name"]`);
        let isPublic = this.tpl.querySelector<HTMLInputElement>(`:scope >.content [name="is-public"]`);

        // Поля обязаны входить в шаблон — иначе обновлять нечего
        if (!name || !isPublic) return;

        // Отображаем данные
        name.value = data.name;
        data.is_public && isPublic.click();

        // Заполняем пикеры цветами темы (пропуски карты добираются базовой палитрой)
        ColorPicker.fill(this.tpl, resolveStoredThemeColors(data.colors));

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
    _template(): HTMLElement {

        // invariant: корневой .cdm-form входит в сам шаблон — querySelector
        // с текстовым HTML всегда находит его
        return new DOMParser().parseFromString(`
        
            <div class="cdm-form theme-edit flex flex-col gap-0 w-full h-full ${CDM_FORM_CLASSES()} w-full">
                <div class="header flex flex-row gap-2 p-2 items-center justify-between ${CDM_FORM_HEADER_CLASSES()}">
                    ${Buttons.circle({ intent: "transparent", attributes: ["action-close"], icon: "ArrowLeft" })}
                    ${Buttons.circle({ intent: "transparent", attributes: ["action-save"], icon: "device-floppy" })}
                </div>
                 <div class="content w-full h-full flex ${CDM_FORM_CONTENT_CLASSES()}">

                    <div class="flex flex-col gap-3 p-3 max-w-[var(--form-max-content-width)] m-auto w-full">

                        <div class="flex flex-col gap-3 ${CDM_FORM_SECTION_CLASSES()}">
                            <span class="flex flex-row gap-2 items-center font-semibold">
                                <span class="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]">
                                    ${Icons.icon("label", { settings: { size: 20 } })?.outerHTML ?? ""}
                                </span>
                                ${t("forms.theme_edit.name")}
                            </span>
                            ${Inputs.create({ placeholder: t("forms.theme_edit.name"), name: "name" })}
                            
                            ${Toggle.switch({
                                name: "is-public", checked: false,
                                toggleText: {
                                    on: t("forms.theme_edit.opened"),
                                    off: t("forms.theme_edit.closed")
                                }
                            })}
                        </div>

                        <div class="flex flex-col gap-3 ${CDM_FORM_SECTION_CLASSES()}">
                            <span class="flex flex-row gap-2 items-center font-semibold">
                                <span class="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]">
                                    ${ColorPicker.icon()}
                                </span>
                                ${t("forms.theme_edit.colors")}
                            </span>
                            <span class="text-sm text-secondary">${t("forms.theme_edit.colors_desc")}</span>

                            <div class="flex flex-col gap-2">
                                ${ColorPicker.group()}
                            </div>
                        </div>

                    </div>

                </div>
            </div>

        `, "text/html").querySelector<HTMLElement>(".cdm-form")!;

    }

}
