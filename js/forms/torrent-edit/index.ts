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
import { saveNameHandler } from "./handlers/save.js";

// Импортируем типы
import type { TorrentItem } from "../video/types.js";
import { t } from "../../utils/i18n/index.js";

/**
 * Настройки формы редактирования торрента.
 */
export interface TorrentEditOptions {

    /** Куда вставить форму. */
    insertInto?: HTMLElement | null | undefined;

}

/**
 * Данные конструктора формы редактирования торрента.
 */
export interface TorrentEditData {

    /** Данные торрента. */
    torrent: TorrentItem;

}

/** Form. */
export class TorrentEdit {


    /** Настройки формы. */
    options: TorrentEditOptions;

    /** Данные торрента. */
    torrent: TorrentItem;

    /** Шаблон формы. */
    tpl: HTMLElement | null = null;

    /** Модальное окно. */
    modal: Overlay | null = null;

    /** Контент формы (скролл-контейнер OverlayScrollbars). */
    content: HTMLElement | null = null;

    /** Инстанс OverlayScrollbars контента. */
    osListScrollInstance: OverlayScrollbars | null = null;

    /**
     * ***************************************************************************
     * Форма редактирования торрента: ручное название карточки и id фильма TMDB.
     * @param data - Данные формы.
     * @param data.torrent - Данные торрента.
     * @param options - Настройки формы.
     * @param options.insertInto - Куда вставить форму.
     * ***************************************************************************
     */
    constructor(data: TorrentEditData, options?: TorrentEditOptions) {

        // Если не передан торрент
        if (!data?.torrent) throw new Error("Не передан: torrent");

        // Устанавливаем настройки: куда вставка — решает вызывающий;
        // без указания — раздел «Видео» (как у video-create)
        this.options = {
            insertInto: FormsRegistry.get("video")?.content
                || document.querySelector(".cdm-form.home .left"),
            ...options
        };

        // Устанавливаем данные
        this.torrent = data.torrent;

        // Проверяем, существует ли уже экземпляр: ключ привязан к торренту —
        // у каждого торрента своя форма редактирования
        const opened = FormsRegistry.getOwner<TorrentEdit>(`torrent-edit:${data.torrent.id}`);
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
                type: "form",
                owner: this,
                id: `torrent-edit:${this.torrent.id}`,
                url: `?torrent-edit=${this.torrent.id}`,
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

            // Сохранить название
            let save = this.tpl.querySelector(":scope >.header [action-save]");
            save?.addEventListener("click", () => saveNameHandler(this));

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
        if (this.modal) FormsRegistry.update(this.modal.options.id, { title: t("forms.torrent_edit.title") });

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

        // Текущий id TMDB: сохранённый у карточки (null — очищен);
        // из метаданных берём только если поле карточки ещё не пришло
        const tmdbId = this.torrent.tmdb_id !== undefined
            ? this.torrent.tmdb_id
            : this.torrent.tmdb_meta?.tmdb_id ?? null;
        const tmdbValue = tmdbId !== null ? String(tmdbId) : "";

        return new DOMParser().parseFromString(`

            <div class="cdm-form torrent-edit flex flex-col gap-0 ${CDM_FORM_CLASSES()} w-full">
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
            attributes: ["action-save"],
            icon: "device-floppy"
        })}
                </div>
                <div class="content w-full h-full flex flex-col ${CDM_FORM_CONTENT_CLASSES()}">
                    <div class="flex flex-col gap-3 p-3 w-full max-w-[var(--form-max-content-width)] mx-auto">

                        <div class="flex flex-col gap-3 ${CDM_FORM_SECTION_CLASSES()}">
                            <span class="flex flex-row gap-2 items-center font-semibold">
                                <span class="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]">
                                    ${Icons.icon("label", { settings: { size: 20 } })?.outerHTML ?? ""}
                                </span>
                                ${t("forms.torrent_edit.name")}
                            </span>
                            ${Inputs.create({
            placeholder: t("forms.torrent_edit.name_placeholder"),
            name: "name",
            value: this.torrent.name
        })}
                        </div>

                        <div class="flex flex-col gap-3 ${CDM_FORM_SECTION_CLASSES()}">
                            <span class="flex flex-row gap-2 items-center font-semibold">
                                <span class="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]">
                                    ${Icons.icon("id", { settings: { size: 20 } })?.outerHTML ?? ""}
                                </span>
                                ${t("forms.torrent_edit.tmdb_id")}
                            </span>
                            ${Inputs.create({
            placeholder: t("forms.torrent_edit.tmdb_id_placeholder"),
            name: "tmdb_id",
            value: tmdbValue,
            attributes: [{ name: "inputmode", value: "numeric" }]
        })}
                            <span class="text-xs text-muted">${t("forms.torrent_edit.tmdb_id_hint")}</span>
                        </div>

                    </div>
                </div>
            </div>

        `, "text/html").querySelector<HTMLElement>(".cdm-form")!;

    }

}
