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
import { Buttons } from "../../components/buttons.js";
import { Inputs } from "../../components/inputs.js";

// Импортируем handlers
import { addTorrentHandler } from "./handlers/add.js";
import { chooseTorrentHandler } from "./handlers/choose_torrent.js";

// Импортируем типы
import { t } from "../../utils/i18n/index.js";

/**
 * Настройки формы добавления торрента.
 */
export interface TorrentAddOptions {

    /** Куда вставить форму. */
    insertInto?: HTMLElement | null | undefined;

}

/** Form. */
export class TorrentAdd {


    /** Настройки формы. */
    options: TorrentAddOptions;

    /** Шаблон формы. */
    tpl: HTMLElement | null = null;

    /** Модальное окно. */
    modal: Overlay | null = null;

    /** Контент формы (скролл-контейнер OverlayScrollbars). */
    content: HTMLElement | null = null;

    /** Инстанс OverlayScrollbars контента. */
    osListScrollInstance: OverlayScrollbars | null = null;

    /** Выбранный .torrent-файл. */
    file: File | null = null;

    /**
     * ***************************************************************************
     * Форма добавления торрента (magnet либо .torrent) во вкладку «Торренты».
     * @param options - Настройки формы.
     * @param options.insertInto - Куда вставить форму.
     * ***************************************************************************
     */
    constructor(options?: TorrentAddOptions) {

        // Поиск открытой формы раздела «Видео»: добавление открывается
        // внутри неё. Если список закрыт — левая колонка home
        const insertInto: HTMLElement | null = FormsRegistry.get("video")?.content
            || document.querySelector(".cdm-form.home .left");

        // Устанавливаем настройки
        this.options = {
            insertInto,
            ...options
        };

        // Проверяем, существует ли уже экземпляр: повторное открытие
        // поднимает ту же форму (id формы фиксированный)
        const opened = FormsRegistry.getOwner<TorrentAdd>("torrent-add");
        if (opened) {
            void opened.modal?.activate();
            return opened;
        }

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
                id: "torrent-add",
                url: `?torrent-add`,
                insertInto: this.options.insertInto,
                closeOnEsc: false,
                closeOnOverlay: false,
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

            // Выбор .torrent-файла
            let choose = this.tpl.querySelector(":scope >.content [action-choose-file]");
            choose?.addEventListener("click", () => chooseTorrentHandler(this));

            // Добавить торрент
            let add = this.tpl.querySelector(":scope >.header [action-add]");
            add?.addEventListener("click", () => addTorrentHandler(this));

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

        // Пилюля рабочего места: заголовки живут в записи реестра
        if (this.modal) FormsRegistry.update(this.modal.options.id, { title: t("forms.torrent_add.title") });

        // Скролл контента (скролл-контейнер входит в шаблон)
        this.content = this.tpl?.querySelector(":scope >.content") ?? null;
        if (this.content) {
            this.osListScrollInstance = OverlayScrollbars(this.content, {
                scrollbars: { autoHide: "scroll" }, overflow: { x: "hidden", y: "scroll" }
            });
        }

        // Обработчики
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

        const tpl = new DOMParser().parseFromString(`

            <div class="cdm-form torrent-add flex flex-col gap-0 ${CDM_FORM_CLASSES()} w-full">
                <div class="header flex flex-row gap-2 p-2 items-center justify-between ${CDM_FORM_HEADER_CLASSES()}">
                    ${Buttons.create({
            intent: "transparent",
            shape: "circle",
            attributes: ["action-close"],
            icon: "ArrowLeft"
        })}
                    ${Buttons.create({
            intent: "transparent",
            shape: "circle",
            attributes: ["action-add"],
            icon: "device-floppy"
        })}
                </div>
                <div class="content w-full h-full flex flex-col ${CDM_FORM_CONTENT_CLASSES()}">
                    <div class="flex flex-col gap-3 p-3 w-full max-w-[var(--form-max-content-width)] mx-auto">

                        <div class="flex flex-col gap-3 ${CDM_FORM_SECTION_CLASSES()}">
                            <span class="flex flex-row gap-2 items-center font-semibold">
                                <span class="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]">
                                    ${Icons.icon("link", { settings: { size: 20 } })?.outerHTML ?? ""}
                                </span>
                                ${t("forms.torrent_add.source")}
                            </span>
                            ${Inputs.textarea({
            placeholder: t("forms.torrent_add.source_placeholder"),
            name: "source",
            rows: 3
        })}
                        </div>

                        <div class="flex flex-col gap-3 ${CDM_FORM_SECTION_CLASSES()}">
                            <span class="flex flex-row gap-2 items-center font-semibold">
                                <span class="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]">
                                    ${Icons.icon("upload", { settings: { size: 20 } })?.outerHTML ?? ""}
                                </span>
                                ${t("forms.torrent_add.file")}
                            </span>
                            ${Buttons.create({
            intent: "primary",
            attributes: ["action-choose-file"],
            icon: "upload",
            text: t("forms.torrent_add.file_choose")
        })}
                            <input type="file" accept=".torrent,application/x-bittorrent" data-file-input class="hidden" />
                            <span data-file-name class="text-sm text-secondary truncate"></span>
                        </div>

                    </div>
                </div>
            </div>

        `, "text/html").querySelector<HTMLElement>(".cdm-form")!;

        return tpl;

    }

}
