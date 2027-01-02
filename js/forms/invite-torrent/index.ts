// Импортируем config
import { CDM_MODAL_CLASSES, CDM_MODAL_HEADER_CLASSES, CDM_MODAL_CONTENT_CLASSES, CDM_MODAL_FOOTER_CLASSES, CDM_FORM_SECTION_CLASSES } from "../../config/constants.js";

// Импортируем utils
import { Logger } from "../../utils/logs/logger.js";
import { FormsRegistry } from "../../core/managers/forms_registry.js";

// Импортируем components
import { Overlay } from "../../components/overlay/index.js";
import { Buttons } from "../../components/buttons.js";

// Импортируем handlers
import { openHandler } from "./handlers/open.js";

// Импортируем типы
import { t } from "../../utils/i18n/index.js";

/**
 * Настройки формы приглашения торрента.
 */
export interface InviteTorrentOptions {

    /** Куда вставить форму. */
    insertInto?: HTMLElement | null | undefined;

}

/**
 * Данные конструктора формы приглашения торрента.
 */
export interface InviteTorrentData {

    /** Link приглашения (nanoid из ссылки /+<link>). */
    invite?: string | undefined;

    /** Название торрента. */
    name?: string | undefined;

    /** Id торрента. */
    torrent_id?: string | undefined;

    /** Настройки формы. */
    options?: InviteTorrentOptions;

}

/** Form. */
export class InviteTorrent {


    /** Настройки формы. */
    options: Required<InviteTorrentOptions>;

    /** Шаблон формы. */
    tpl: HTMLElement | null = null;

    /** Модальное окно формы. */
    modal: Overlay | null = null;

    /** Link ссылки приглашения. */
    invite: string | undefined;

    /** Название торрента. */
    name: string | undefined;

    /**
     * ***************************************************************************
     * Форма приглашения-ссылки на торрент.
     * @param data - Данные.
     * @param data.invite - Link приглашения.
     * @param data.name - Название торрента.
     * @param data.options - Настройки формы.
     * ***************************************************************************
     */
    constructor(data: InviteTorrentData) {

        // Устанавливаем настройки
        this.options = {
            insertInto: document.body,
            ...data?.options
        };

        // Устанавливаем данные
        this.invite = data?.invite;
        this.name = data?.name;

        // Повторное открытие поднимает уже открытую форму
        const opened = FormsRegistry.getOwner<InviteTorrent>("invite-torrent");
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

            // Модальное окно
            this.modal = new Overlay(this.tpl, {
                type: "modal",
                owner: this,
                id: "invite-torrent",
                insertInto: this.options.insertInto,
                closeOnEsc: true,
                closeOnOverlay: true,
                onOpen: () => this._handlers(),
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

            // Закрыть
            let close = this.tpl?.querySelector(":scope >.footer [action-close]");
            close?.addEventListener("click", () => this.modal?.close());

            // Принять приглашение
            let open = this.tpl?.querySelector(":scope >.footer [action-open]");
            open?.addEventListener("click", () => openHandler(this));

            // Название торрента
            let name = this.tpl?.querySelector(":scope [data-name]");
            if (name) name.textContent = this.name ?? "";

        } catch (error) {
            Logger.error(error);
        }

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

            <div class="cdm-modal invite-torrent flex flex-col gap-0 ${CDM_MODAL_CLASSES()}">
                 <div class="${CDM_MODAL_HEADER_CLASSES()}">
                    <span class="font-semibold text-lg">${t("forms.invite_torrent.title")}</span>
                </div>
                 <div class="${CDM_MODAL_CONTENT_CLASSES()}">

                    <div class="flex flex-col gap-2 items-center w-full">

                        <div class="flex flex-col gap-1 items-center ${CDM_FORM_SECTION_CLASSES()} p-4 w-full">
                            <span data-name class="font-semibold"></span>
                            <span class="text-[var(--color-brand)] dark:text-[var(--color-brand)] text-sm">${t("forms.invite_torrent.torrent")}</span>
                        </div>

                    </div>

                </div>
                <div class="${CDM_MODAL_FOOTER_CLASSES()}">
                    ${Buttons.create({ attributes: ["action-close"], classes: ["w-full"], text: t("forms.invite_torrent.cancel") })}
                    ${Buttons.primary({ attributes: ["action-open"], classes: ["w-full"], text: t("forms.invite_torrent.open") })}
                </div>
            </div>

        `, "text/html").querySelector<HTMLElement>(".cdm-modal")!;

    }

}
