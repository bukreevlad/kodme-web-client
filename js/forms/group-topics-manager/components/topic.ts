// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { GestureController } from "../../../utils/gesture_controller.js";
import { IsMobile } from "../../../utils/helpers/is_mobile.js";

// Импортируем handlers
import { topicContextMenuHandler } from "../../group-topic-settings/handlers/topic_menu.js";

// Импортируем типы
import { isGroupTopicRecord } from "../types.js";
import type { GroupTopicsManager } from "../index.js";
import type { GroupTopicRecord } from "../types.js";
import type { TopicMenuTarget } from "../../group-topic-settings/handlers/topic_menu.js";

/**
 * ***************************************************************************
 * THEME_ITEM - строка темы в списке менеджера тем группы.
 *
 * Строка подписывается на `item::updated::<id>` локального стора формы и
 * регистрирует себя в реестре DOM-копий стора, чтобы стор удалил все
 * копии разом. В DOM строка вставляется через её поле `element`.
 * ***************************************************************************
 */
export class ThemeItem {

    /** Форма-владелец строки. */
    form: GroupTopicsManager;

    /** Данные строки (запись темы из стора). */
    data: GroupTopicRecord;

    /** DOM-элемент строки. */
    element: HTMLElement;

    /**
     * ***************************************************************************
     * Создать строку темы.
     * @param form - Форма-владелец.
     * @param data - Данные темы.
     * ***************************************************************************
     */
    constructor(form: GroupTopicsManager, data: GroupTopicRecord) {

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
            <div class="item flex flex-col gap-0 w-full p-2 hover:bg-[var(--second-bg)] active:bg-[var(--second-bg)] rounded-lg cursor-pointer">
                <span data-display-name class="font-semibold truncate"></span>
                <span data-author class="text-sm text-secondary truncate"></span>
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
    _setup(data: GroupTopicRecord): void {

        try {

            // Сохраняем актуальные данные
            this.data = data;

            // Устанавливаем элементы
            let name = this.element.querySelector<HTMLElement>(":scope [data-display-name]");
            let author = this.element.querySelector<HTMLElement>(":scope [data-author]");

            // Отображаем данные
            if (name) name.textContent = data.display_name ?? null;
            if (author) author.textContent = data.author_name ?? null;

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

        // Данные пунктов меню темы (читаются в момент открытия меню):
        // менеджер открывается из раздела «Управление темами», доступного
        // только с правом управления темами
        const target = (): TopicMenuTarget => ({
            channelId: this.data.id,
            topicName: this.data.display_name ?? null,
            parentChannelId: this.form.channelId,
            canManage: true
        });

        // Контекстное меню темы: на мобильных — долгий тап, на ПК — правый
        // клик. Слушатель click не вешается: после долгого тапа браузер
        // генерирует синтетический click
        const gestureController = new GestureController(this.element, {
            threshold: 5,
            tap: {
                longTapTimeout: 500,
                onLongTap: (event) => {

                    // Долгий тап — мобильное меню темы; на ПК то же делает правый клик
                    if (!IsMobile.get()) return;
                    if (event.cancelable) event.preventDefault();

                    topicContextMenuHandler(event, target());

                }
            },
            onContextMenu: (event) => {

                event.preventDefault();
                if (IsMobile.get()) return;

                // На мобильных долгое удержание порождает и contextmenu, и
                // долгий тап — меню открывает только один из них
                event.stopPropagation();
                topicContextMenuHandler(event, target());

            }
        });

        // Контроллер жестов держит слушатели на document — снимаем их
        // вместе со строкой при удалении из стора
        this.form.store.addItemSubscription(this.data.id, () => gestureController.destroy());

    }

    /**
     * ***************************************************************************
     * ПУБЛИЧНЫЙ МЕТОД: Обновление элемента
     * @param data - Новые данные темы.
     * ***************************************************************************
     */
    update(data: GroupTopicRecord): void {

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

            // Формируем уникальное имя события: шаблон передаётся в вызов
            // напрямую — промежуточная const схлопнула бы шаблонный литерал
            // в string, не проходящий в тип события стора
            let unsubscribe = this.form.store.on(`item::updated::${this.data.id}`, (data) => {

                // Пейлоад типизирован как unknown: перерисовываем строку
                // только если пришла запись темы
                if (isGroupTopicRecord(data)) this.update(data);

            });

            // Запоминаем отписку в сторе — она вызовется при удалении элемента
            this.form.store.addItemSubscription(this.data.id, unsubscribe);

        } catch (error) {
            Logger.error(error);
        }

    }

}
