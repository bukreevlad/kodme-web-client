// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем components
import { Avatars } from "../../../components/avatars.js";
import { Buttons } from "../../../components/buttons.js";

// Импортируем forms
import { ChannelProfileModerator } from "../dialogs/profile-moderator/index.js";

// Импортируем handlers
import { removeModeratorHandler } from "../handlers/remove_moderator.js";

// Импортируем типы
import { isChannelModeratorRecord } from "../types.js";
import type { ChannelModeratorsManager } from "../index.js";
import type { ChannelModeratorFlags, ChannelModeratorRecord } from "../types.js";
import { t } from "../../../utils/i18n/index.js";

/** Классы плашки права модератора: серый фон темы и базовый цвет текста. */
const PERMISSION_BADGE_CLASSES = "flex p-1 text-xs rounded-md bg-[var(--second-bg)] text-[var(--text-color)]";

/** Порядок плашек прав модератора в строке списка. */
const MODERATOR_PERMISSIONS: Array<keyof ChannelModeratorFlags> = [
    "can_deleted_message",
    "can_clean_messages",
    "can_restrict_members",
    "can_invite_users",
    "can_pin_messages",
    "can_posting_messages",
    "can_edit_info",
    "can_manage_topics"
];

/**
 * Плашка права модератора с короткой подписью из локалей.
 * @param field - Поле права в записи модератора.
 * @returns DOM-элемент плашки.
 */
function createPermissionBadge(field: keyof ChannelModeratorFlags): HTMLElement {
    let badge = document.createElement("div");
    badge.className = PERMISSION_BADGE_CLASSES;
    badge.textContent = t(`forms.channel_moderators_manager.components.user.${field}`);
    return badge;
}

/**
 * ***************************************************************************
 * MODERATOR_ITEM - строка модератора в списке менеджера модераторов канала.
 *
 * Строка подписывается на `item::updated::<id>` локального стора формы и
 * регистрирует себя в реестре DOM-копий стора, чтобы стор удалил все
 * копии разом. Клик по строке открывает диалог настроек модератора.
 * ***************************************************************************
 */
export class ModeratorItem {

    /** Форма-владелец строки. */
    form: ChannelModeratorsManager;

    /** Данные строки (запись модератора из стора). */
    data: ChannelModeratorRecord;

    /** DOM-элемент строки. */
    element: HTMLElement;

    /**
     * ***************************************************************************
     * Создать строку модератора.
     * @param form - Форма-владелец.
     * @param data - Данные модератора.
     * ***************************************************************************
     */
    constructor(form: ChannelModeratorsManager, data: ChannelModeratorRecord) {

        // Записываем данные
        this.form = form;
        this.data = data;

        // Создаем DOM-элемент из шаблона
        this.element = this._template();

        // Регистрируем DOM-копию строки в реестре стора
        this.form.store.registerDomElement(this.data.id, this.element);

        // Устанавливаем начальные данные
        this._setup(this.data);

        // Прикрепляем обработчики событий
        this._actions();

        // Подписываем на обновление
        this._subscribeToUpdates();

    }

    /**
     * ***************************************************************************
     * Шаблон элемента (Private Method)
     * Используем DOMParser для безопасного и чистого создания элемента.
     * ***************************************************************************
     */
    _template(): HTMLElement {

        // Мы используем <template> tag или DOMParser для создания DOM без innerHTML
        const element = new DOMParser().parseFromString(`
            <div class="item flex flex-row gap-2 p-2 items-center rounded-lg hover:bg-[var(--second-bg)] active:bg-[var(--second-bg)] cursor-pointer">
                <div class="cdm-avatar relative"></div>
                <div class="flex flex-row justify-between w-full overflow-hidden">
                    <div class="flex flex-col gap-0 justify-center items-start w-full">
                        <div class="flex flex-col gap-0 justify-between items-start">
                            <span data-display-name class="flex flex-1 font-semibold truncate"></span>
                            <div data-permissions class="flex flex-row flex-wrap gap-2"></div>
                        </div>
                    </div>
                </div>
                ${Buttons.transparent({ shape: "circle", attributes: ["action-remove"], icon: "trash", classes: ["shrink-0"] })}
            </div>
        `, "text/html").querySelector<HTMLElement>(".item");

        // Своя разметка всегда содержит «.item» — без элемента элемент списка не создаётся
        if (!element) throw new Error("Не найден шаблон: .item");

        return element;

    }

    /**
     * ***************************************************************************
     * Установка/Перерисовка данных (Private Method).
     * ***************************************************************************
     */
    _setup(data: ChannelModeratorRecord): void {

        try {

            // Устанавливаем элементы
            let avatar = this.element.querySelector<HTMLElement>(":scope .cdm-avatar");
            let name = this.element.querySelector<HTMLElement>(":scope [data-display-name]");

            // Контейнер плашек прав модератора
            let permissions = this.element.querySelector<HTMLElement>(":scope [data-permissions]");

            // Аватар
            new Avatars({
                element: avatar,
                id: data.user_id,
                name: data.display_name,
                image: data.avatar,
                size: "lg"
            });

            // Отображаем данные
            if (name) name.textContent = data.display_name ?? null;

            // Плашки выставленных прав: список перерисовывается целиком
            if (permissions) permissions.replaceChildren(...MODERATOR_PERMISSIONS
                .filter((field) => data[field] === true)
                .map((field) => createPermissionBadge(field)));

        } catch (error) {
            Logger.error(error);
        }

    }

    /**
     * ***************************************************************************
     * Обработчики (Private Method).
     * ***************************************************************************
     */
    _actions(): void {

        // Удалить модератора: клик по кнопке не должен открывать настройки
        const remove = this.element?.querySelector(":scope [action-remove]");
        remove?.addEventListener("click", (event) => {
            event.stopPropagation();
            removeModeratorHandler(this.form, this.data.user_id);
        });

        // Открыть настройки модератора
        this.element?.addEventListener("click", () => new ChannelProfileModerator({
            userId: this.data.user_id,
            channelId: this.form.channelId
        }));

    }

    /**
     * ***************************************************************************
     * ПУБЛИЧНЫЙ МЕТОД: Обновление элемента
     * @param data - Новые данные модератора.
     * ***************************************************************************
     */
    update(data: ChannelModeratorRecord): void {

        // Сохраняем актуальные данные
        this.data = data;

        // Передаем новые данные в _setup, чтобы перерисовать DOM
        this._setup(data);

    }

    /**
     * ***************************************************************************
     * Подписка на точечное событие обновления (Private Method).
     * ***************************************************************************
     */
    _subscribeToUpdates(): void {

        try {

            // Подписываемся и сохраняем функцию отписки.
            // Шаблон передаётся в вызов напрямую — промежуточная const
            // схлопнула бы шаблонный литерал в string, не проходящий
            // в тип события стора
            let unsubscribe = this.form.store.on(`item::updated::${this.data.id}`, (data) => {

                // Пейлоад типизирован как unknown: перерисовываем строку
                // только если пришла запись модератора
                if (isChannelModeratorRecord(data)) this.update(data);

            });

            // Запоминаем отписку в сторе — она вызовется при удалении элемента
            this.form.store.addItemSubscription(this.data.id, unsubscribe);

        } catch (error) {
            Logger.error(error);
        }

    }

}
