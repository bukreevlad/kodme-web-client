// Импортируем сторонние пакеты
import { OverlayScrollbars } from "overlayscrollbars";

// Импортируем config
import { CDM_FORM_CLASSES, CDM_FORM_HEADER_CLASSES, CDM_FORM_CONTENT_CLASSES } from "../../config/constants.js";

// Импортируем utils
import { Logger } from "../../utils/logs/logger.js";
import { FormsRegistry } from "../../core/managers/forms_registry.js";

// Импортируем components
import { Overlay } from "../../components/overlay/index.js";
import { Buttons } from "../../components/buttons.js";
import { EmptyState } from "../../components/empty_state.js";

// Импортируем functions
import { loadPlaylists } from "./functions/load_playlists.js";

// Импортируем i18n
import { t } from "../../utils/i18n/index.js";

/**
 * Настройки формы выбора музыкального плейлиста.
 */
export interface MusicPlaylistPickerOptions {

    /** Куда вставить форму. */
    insertInto?: HTMLElement | null;

}

/**
 * Данные конструктора формы.
 */
export interface MusicPlaylistPickerData {

    /** Id трека, который добавляется. */
    trackId: string;

    /** Настройки формы. */
    options?: MusicPlaylistPickerOptions;

}

/** Form. */
export class MusicPlaylistPicker {


    // Переменные формы
    trackId: string;
    options: MusicPlaylistPickerOptions;

    // Каркас: шаблон, модалка, контент и instance скролла
    tpl: HTMLElement | null;
    modal: Overlay | null;
    content: HTMLElement | null;
    osListScrollInstance: OverlayScrollbars | null;

    /**
     * ***************************************************************************
     * Форма выбора музыкального плейлиста для добавления трека.
     * @param data - Данные.
     * @param data.trackId - Id трека.
     * @param data.options - Настройки формы.
     * @param data.options.insertInto - Куда вставить форму.
     * ***************************************************************************
     */
    constructor(data: MusicPlaylistPickerData) {

        // Если не передан trackId
        if (!data?.trackId) throw new Error("Не передан: trackId");

        // Поиск открытой формы раздела «Музыка»: выбор открывается
        // поверх неё (stack)
        const insertInto: HTMLElement | null = FormsRegistry.get("music")?.content
            || document.querySelector(".cdm-form.home .left");

        // Устанавливаем настройки
        this.options = {
            insertInto,
            ...data?.options
        };

        // Переменные формы
        this.trackId = data.trackId;
        this.tpl = null;
        this.modal = null;
        this.content = null;
        this.osListScrollInstance = null;

        // Проверяем, существует ли уже экземпляр
        const opened = FormsRegistry.getOwner<MusicPlaylistPicker>(`music-playlist-picker:${data.trackId}`);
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

            // Без шаблона открывать форму не из чего
            if (!this.tpl) return;

            // Форма
            this.modal = new Overlay(this.tpl, {
                type: "form",
                owner: this,
                id: `music-playlist-picker:${this.trackId}`,
                placement: "stack",
                url: `?music-playlist-picker=${this.trackId}`,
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
            const close = this.tpl.querySelector(":scope >.header [action-close]");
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
            this.content = this.tpl.querySelector(":scope >.content");

            // Инициализируем скролл (скролл-контейнер входит в шаблон)
            const content = this.content;
            if (content) {
                this.osListScrollInstance = OverlayScrollbars(content, {
                    scrollbars: { autoHide: "scroll" }, overflow: { x: "hidden", y: "scroll" }
                });
            }

            // Список плейлистов для выбора
            await loadPlaylists(this);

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
    _template(): HTMLElement | null {

        // invariant: корневой .cdm-form входит в сам шаблон — querySelector
        // с текстовым HTML всегда находит его
        return new DOMParser().parseFromString(`

            <div class="cdm-form music-playlist-picker flex flex-col gap-0 ${CDM_FORM_CLASSES()} w-full">
                <div class="header flex flex-row gap-2 p-2 items-center justify-between ${CDM_FORM_HEADER_CLASSES()}">
                    <div class="flex flex-row gap-2 items-center min-w-0">
                        ${Buttons.transparent({ shape: "circle", attributes: ["action-close"], icon: "ArrowLeft" })}
                        <span class="font-semibold text-lg truncate">${t("forms.music_playlist_picker.title")}</span>
                    </div>
                </div>
                 <div class="content w-full h-full flex flex-col gap-2 ${CDM_FORM_CONTENT_CLASSES()}">
                    <div data-list class="flex flex-col gap-2 p-2 w-full"></div>

                    ${EmptyState.create({
                        title: t("forms.music_playlist_picker.empty.title"),
                        description: t("forms.music_playlist_picker.empty.desc"),
                        icon: "list",
                        compact: true,
                        attributes: ["data-empty"],
                        classes: ["hidden"]
                    }).html}
                </div>
            </div>

        `, "text/html").querySelector<HTMLElement>(".cdm-form")!;

    }

}
