// Импортируем сторонние пакеты
import { OverlayScrollbars } from "overlayscrollbars";

// Импортируем config
import { CDM_FORM_CLASSES, CDM_FORM_HEADER_CLASSES, CDM_FORM_CONTENT_CLASSES, CDM_FORM_SECTION_CLASSES } from "../../config/constants.js";

// Импортируем utils
import { Logger } from "../../utils/logs/logger.js";
import { FormsRegistry } from "../../core/managers/forms_registry.js";
import { Icons } from "../../utils/icons.js";
import { LocalStorage } from "../../utils/local_storage.js";

// Импортируем components
import { Overlay } from "../../components/overlay/index.js";
import { Buttons } from "../../components/buttons.js";
import { Toggle } from "../../components/toggle.js";

// Импортируем handlers
import { crossfadeChangeHandler } from "./handlers/crossfade_change.js";
import { durationChangeHandler } from "./handlers/duration_change.js";
import { sleepTimerChangeHandler } from "./handlers/sleep_timer_change.js";
import { t } from "../../utils/i18n/index.js";

/**
 * Настройки формы настроек проигрывателя.
 */
export interface AudioPlayerSettingsOptions {

    /** Куда вставить форму. */
    insertInto?: HTMLElement | null;

}

/** Form. */
export class AudioPlayerSettings {


    /**
     * ***************************************************************************
     * Форма настроек проигрывателя: плавная смена треков (crossfade)
     * и длительность перехода. Значения живут в настройках сессии
     * (`settings.audio_player`).
     * @param options - Настройки формы.
     * @param options.insertInto - Куда вставить форму.
     * ***************************************************************************
     */
    constructor(options?: AudioPlayerSettingsOptions) {

        // Поиск открытой формы раздела «Музыка»: настройки открываются
        // поверх неё. Если список закрыт — остаётся левая колонка home
        const insertInto: HTMLElement | null = FormsRegistry.get("music")?.content
            || document.querySelector(".cdm-form.home .left");

        // Устанавливаем настройки
        this.options = {
            insertInto,
            ...options
        }

        // Переменные формы
        this.tpl = null;
        this.modal = null;
        this.content = null;
        this.osListScrollInstance = null;

        // Проверяем, существует ли уже экземпляр
        const opened = FormsRegistry.getOwner<AudioPlayerSettings>("audio-player-settings");
        if (opened) return opened;

        // Инициализация
        this._init();

    }

    // Настройки формы
    options: AudioPlayerSettingsOptions;

    // Каркас: шаблон, модалка, контент
    tpl: HTMLElement | null;
    modal: Overlay | null;
    content: HTMLElement | null;
    osListScrollInstance: OverlayScrollbars | null;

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
                id: "audio-player-settings",
                url: `?audio-player-settings`,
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

            // Плавная смена треков
            const crossfade = this.tpl.querySelector<HTMLInputElement>(`:scope >.content [name="crossfade"]`);
            crossfade?.addEventListener("change", () => crossfadeChangeHandler(this));

            // Длительность перехода
            const durations = this.tpl.querySelectorAll<HTMLInputElement>(`:scope >.content [name="crossfade-duration"]`);
            durations.forEach(input => input?.addEventListener("change", () => durationChangeHandler(this)));

            // Таймер сна
            const sleepTimer = this.tpl.querySelectorAll<HTMLInputElement>(`:scope >.content [name="sleep-timer"]`);
            sleepTimer.forEach(input => input?.addEventListener("change", () => sleepTimerChangeHandler(this)));

            // Активируем переключатели
            Toggle.hydrate(this.tpl);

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

            // Сессия пользователя: значения настроек из неё
            const session = LocalStorage.session;
            if (!session) return;

            const settings = session.settings.audio_player;
            const enabled = settings?.crossfade_enabled === true;
            const duration = settings?.crossfade_duration ?? 3;

            // Плавная смена треков (checked до hydrate — как в формах трека)
            const crossfade = this.tpl.querySelector<HTMLInputElement>(`:scope >.content [name="crossfade"]`);
            if (crossfade) crossfade.checked = enabled;

            // Секция длительности видна только при включённой плавности
            this._toggleDurationSection(enabled);

            // Длительность перехода: карточка текущего значения
            const durationInput = this.tpl.querySelector<HTMLInputElement>(`:scope >.content [name="crossfade-duration"][value="${duration}"]`);
            durationInput?.click();

            // Таймер сна: отметка через checked, а не click() — событие change
            // перевооружило бы таймер заново
            const sleepMode = settings?.sleep_timer;
            const sleepValue = sleepMode === "end_of_track"
                ? "end"
                : (typeof sleepMode === "number" && sleepMode > 0 ? String(sleepMode) : "off");
            const sleepInput = this.tpl.querySelector<HTMLInputElement>(`:scope >.content [name="sleep-timer"][value="${sleepValue}"]`);
            if (sleepInput) sleepInput.checked = true;

            // Статус активного таймера
            this._updateSleepStatus();

        } catch (error) {
            Logger.error(error);
        }

    }

    /**
     * ***************************************************************************
     * Строка статуса активного таймера сна: остаток минут либо «до конца
     * трека»; скрыта, пока таймер не запущен.
     * ***************************************************************************
     */
    _updateSleepStatus(): void {

        const status = this.tpl?.querySelector<HTMLElement>(`:scope >.content [data-sleep-status]`);
        if (!status) return;

        const settings = LocalStorage.session?.settings.audio_player;
        const mode = settings?.sleep_timer;
        if (mode === undefined || mode === null) {
            status.classList.add("hidden");
            status.textContent = "";
            return;
        }

        if (mode === "end_of_track") {
            status.textContent = t("forms.audio_player_settings.sleep_timer_status_track");
        } else {
            const until = Number(settings?.sleep_timer_until);
            const minutes = Number.isFinite(until) ? Math.max(1, Math.ceil((until - Date.now()) / 60000)) : mode;
            status.textContent = t("forms.audio_player_settings.sleep_timer_status", { minutes });
        }

        status.classList.remove("hidden");

    }

    /**
     * ***************************************************************************
     * Показ/скрытие секции длительности перехода.
     * ***************************************************************************
     */
    _toggleDurationSection(visible: boolean): void {

        const section = this.tpl?.querySelector<HTMLElement>(`:scope >.content [data-crossfade-duration]`);
        if (!section) return;

        section.classList.toggle("hidden", !visible);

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

        return new DOMParser().parseFromString(`

            <div class="cdm-form audio-player-settings flex flex-col gap-0 ${CDM_FORM_CLASSES()} w-full">
                <div class="header flex flex-row gap-2 p-2 items-center ${CDM_FORM_HEADER_CLASSES()}">
                    ${Buttons.transparent({ shape: "circle", attributes: ["action-close"], icon: "ArrowLeft" })}
                    <span class="flex-1 font-semibold text-base truncate">${t("forms.audio_player_settings.title")}</span>
                </div>
                 <div class="content w-full h-full flex ${CDM_FORM_CONTENT_CLASSES()}">

                    <div class="flex flex-col gap-3 p-3 max-w-[var(--form-max-content-width)] m-auto w-full">

                        <div class="flex flex-col gap-3 ${CDM_FORM_SECTION_CLASSES()}">
                            <span class="flex flex-row gap-2 items-center font-semibold">
                                <span class="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]">
                                    ${Icons.icon("player-play", { settings: { size: 20 } })?.outerHTML ?? ""}
                                </span>
                                ${t("forms.audio_player_settings.crossfade")}
                            </span>
                            <span class="text-sm text-secondary">${t("forms.audio_player_settings.crossfade_desc")}</span>
                            ${Toggle.switch({
            name: "crossfade",
            checked: false,
            toggleText: {
                on: t("forms.audio_player_settings.enabled"),
                off: t("forms.audio_player_settings.disabled")
            }
        })}
                        </div>

                        <div data-crossfade-duration class="hidden flex flex-col gap-3 ${CDM_FORM_SECTION_CLASSES()}">
                            <span class="flex flex-row gap-2 items-center font-semibold">
                                <span class="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]">
                                    ${Icons.icon("clock", { settings: { size: 20 } })?.outerHTML ?? ""}
                                </span>
                                ${t("forms.audio_player_settings.duration")}
                            </span>
                            ${Toggle.cardGroup([
        { name: "crossfade-duration", value: "2", checked: false, text: t("forms.audio_player_settings.duration_2") },
        { name: "crossfade-duration", value: "3", checked: true, text: t("forms.audio_player_settings.duration_3") },
        { name: "crossfade-duration", value: "4", checked: false, text: t("forms.audio_player_settings.duration_4") },
        { name: "crossfade-duration", value: "5", checked: false, text: t("forms.audio_player_settings.duration_5") },
        { name: "crossfade-duration", value: "6", checked: false, text: t("forms.audio_player_settings.duration_6") }
    ])}
                        </div>

                        <div class="flex flex-col gap-3 ${CDM_FORM_SECTION_CLASSES()}">
                            <span class="flex flex-row gap-2 items-center font-semibold">
                                <span class="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]">
                                    ${Icons.icon("Moon", { settings: { size: 20 } })?.outerHTML ?? ""}
                                </span>
                                ${t("forms.audio_player_settings.sleep_timer")}
                            </span>
                            <span class="text-sm text-secondary">${t("forms.audio_player_settings.sleep_timer_desc")}</span>
                            ${Toggle.cardGroup([
        { name: "sleep-timer", value: "off", checked: true, text: t("forms.audio_player_settings.sleep_timer_off") },
        { name: "sleep-timer", value: "15", checked: false, text: t("forms.audio_player_settings.sleep_timer_15") },
        { name: "sleep-timer", value: "30", checked: false, text: t("forms.audio_player_settings.sleep_timer_30") },
        { name: "sleep-timer", value: "45", checked: false, text: t("forms.audio_player_settings.sleep_timer_45") },
        { name: "sleep-timer", value: "60", checked: false, text: t("forms.audio_player_settings.sleep_timer_60") },
        { name: "sleep-timer", value: "90", checked: false, text: t("forms.audio_player_settings.sleep_timer_90") },
        { name: "sleep-timer", value: "end", checked: false, text: t("forms.audio_player_settings.sleep_timer_track") }
    ])}
                            <span data-sleep-status class="hidden text-sm text-muted"></span>
                        </div>

                    </div>

                </div>
            </div>

        `, "text/html").querySelector<HTMLElement>(".cdm-form");

    }

}
