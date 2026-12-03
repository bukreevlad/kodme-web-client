// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { GestureController } from "../../../utils/gesture_controller.js";
import { IsMobile } from "../../../utils/helpers/is_mobile.js";

// Импортируем components
import { Avatars } from "../../../components/avatars.js";

// Импортируем handlers
import { topicContextMenuHandler } from "../../group-topic-settings/handlers/topic_menu.js";

// Импортируем components
import { createLastMessage } from "./channel_last_message.js";

// Импортируем functions
import { openChat } from "../functions/open_chat.js";
import { canManageTopic } from "../functions/can_manage_topic.js";

// Импортируем типы
import { isChannelRecord } from "../../main/types.js";
import type { GroupTopics } from "../index.js";
import type { ChannelRecord } from "../../main/types.js";
import type { TopicMenuTarget } from "../../group-topic-settings/handlers/topic_menu.js";
import { I18n, t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * TOPIC_ITEM - строка темы (или общего чата группы) в списке формы тем.
 *
 * Строка подписывается на `item::updated::<id>` локального стора формы и
 * регистрирует себя в реестре DOM-копий стора, чтобы стор удалил все
 * копии разом.
 * ***************************************************************************
 */
export class TopicItem {

    /** Форма-владелец строки. */
    form: GroupTopics;

    /** Данные строки (запись канала из стора). */
    data: ChannelRecord;

    /** DOM-элемент строки. */
    element: HTMLElement;

    /**
     * ***************************************************************************
     * Создать строку темы.
     * @param form - Форма-владелец.
     * @param data - Данные канала.
     * ***************************************************************************
     */
    constructor(form: GroupTopics, data: ChannelRecord) {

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
                    <div class="flex flex-col gap-1 justify-center w-full">
                        <div class="flex flex-row gap-2 justify-between items-center">
                            <span data-name class="flex flex-1 font-semibold truncate"></span>
                            <span data-created-at class="text-sm text-muted"></span>
                        </div>
                        <span data-last-message class="text-secondary text-sm"></span>
                    </div>
                </div>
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
    _setup(data: ChannelRecord): void {

        try {

            // Сохраняем актуальные данные
            this.data = data;

            // Устанавливаем элементы
            let avatar = this.element.querySelector<HTMLElement>(":scope >.cdm-avatar");
            let name = this.element.querySelector<HTMLElement>(":scope [data-name]");
            let lastMessage = this.element.querySelector<HTMLElement>(":scope [data-last-message]");
            let lastMessagecreatedAt = this.element.querySelector<HTMLElement>(":scope [data-created-at]");

            // Аватар
            new Avatars({
                element: avatar,
                id: data.id,
                name: data.display_name,
                image: data.avatar,
                size: "xl",
                wrapClasses: [data.kind === "group" ? "rounded-xl" : "rounded-full"]
            });

            // Название
            if (name) name.textContent = data.display_name ?? null;

            // Последнее сообщение
            if (data.last_message) {

                // Очищаем
                if (lastMessage) lastMessage.innerHTML = "";

                // Отображаем сообщение
                lastMessage?.appendChild(createLastMessage(this, this.data));

                // Дата пересобирается при смене языка (Intl на новой локали)
                if (lastMessagecreatedAt) I18n.setTime(lastMessagecreatedAt, data.last_message.created_at, "telegram");

            } else {
                if (lastMessage) lastMessage.textContent = t("forms.main.components.channels.last_message.empty_messages");
            }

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

        // Меню действий показывается только у строк тем (не у «Общего» чата)
        const isTopic = this.data.kind === "topic" || this.data.parent_channel_id != null;

        // Данные пунктов меню темы (читаются в момент открытия меню)
        const target = (): TopicMenuTarget => ({
            channelId: this.data.id,
            topicName: this.data.display_name ?? null,
            parentChannelId: this.form.channel.id,
            canManage: canManageTopic(this.form.channel, this.data)
        });

        // Жесты вместо голого click: на мобильных чат открывается тапом,
        // контекстное меню темы — долгим тапом; на ПК меню вызывается правым
        // кликом. Слушатель click не вешается: после долгого тапа браузер
        // генерирует синтетический click, и чат открылся бы поверх меню
        const gestureController = new GestureController(this.element, {
            threshold: 5,
            tap: {
                longTapTimeout: 500,
                onTap: () => openChat(this.data.id),
                onLongTap: (event) => {

                    // Долгий тап — мобильное меню темы; на ПК то же делает правый клик
                    if (!isTopic || !IsMobile.get()) return;
                    if (event.cancelable) event.preventDefault();

                    topicContextMenuHandler(event, target());

                }
            },
            onContextMenu: (event) => {

                event.preventDefault();
                if (!isTopic || IsMobile.get()) return;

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
     * @param data - Новые данные канала.
     * ***************************************************************************
     */
    update(data: ChannelRecord): void {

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

            // Подписываемся на событие обновления: шаблон события передаётся
            // в вызов напрямую — промежуточная const схлопнула бы шаблонный
            // литерал в string, не проходящий в тип события стора
            let unsubscribe = this.form.store.on(`item::updated::${this.data.id}`, (data) => {

                // Пейлоад типизирован как unknown: перерисовываем строку
                // только если пришла запись канала
                if (isChannelRecord(data)) this.update(data);

            });

            // Запоминаем отписку в сторе — она вызовется при удалении элемента
            this.form.store.addItemSubscription(this.data.id, unsubscribe);

        } catch (error) {
            Logger.error(error);
        }

    }

}
