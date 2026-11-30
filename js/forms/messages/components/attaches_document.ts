// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { formatBytes } from "../../../utils/string/format_bytes.js";
import { IsMobile } from "../../../utils/helpers/is_mobile.js";
import { GestureController } from "../../../utils/gesture_controller.js";
import { PlatformBridge } from "../../../utils/platform.bridge.js";

// Импортируем components
import { Buttons } from "../../../components/buttons.js";

// Импортируем handlers
import { documentContextMenuHandler } from "./handlers/document_context_menu.js";

// Импортируем типы
import type { AttachmentData } from "./types.js";

/**
 * ***************************************************************************
 * createDocumentItem - строка документа: имя, размер, кнопка скачивания
 * и контекстное меню.
 *
 * Скачивание — нативное, силами платформы (см. PlatformBridge.downloadFile):
 * загрузкой и её отменой управляет менеджер загрузок.
 * @param data - Данные вложения (id, file_name, size и т.д.).
 * @returns DOM-элемент вложения.
 * ***************************************************************************
 */
export function createDocumentItem(data: AttachmentData): HTMLElement {

    // Актуальные данные вложения: __update__ может подменить объект
    let current = data;
    let downloadButton: Buttons | null = null;

    /**
     * ***************************************************************************
     * Шаблон элемента.
     * ***************************************************************************
     */
    function template(): HTMLElement {
        const element = new DOMParser().parseFromString(`
            <div class="item document relative flex flex-row items-center w-full gap-2 p-1 rounded-lg hover:bg-[var(--second-bg)] active:bg-[var(--second-bg)] cursor-pointer">
                <button action-download></button>
                <div class="flex flex-col gap-0 justify-center overflow-hidden">
                    <span data-name class="font-semibold w-full truncate"></span>
                    <span data-size class="text-muted text-sm"></span>
                </div>
            </div>
        `, "text/html").querySelector<HTMLElement>(".item");

        // Своя разметка всегда содержит «.item» — без элемента элемент списка не создаётся
        if (!element) throw new Error("Не найден шаблон: .item");

        return element;
    }

    /**
     * ***************************************************************************
     * Установка/Перерисовка данных.
     * ***************************************************************************
     */
    function setup(data: AttachmentData): void {

        try {

            // Записываем данные
            current = data;

            // Устанавливаем элементы
            let downloadPlaceholder = element.querySelector("[action-download]");
            const name = element.querySelector<HTMLElement>(":scope [data-name]");
            const size = element.querySelector<HTMLElement>(":scope [data-size]");

            // Устанавливаем данные
            if (name) name.textContent = data.file_name || data.name || null;
            if (size) size.textContent = formatBytes(data.size ?? 0);

            // Устанавливаем кнопку управления
            downloadButton = Buttons.circle({
                attributes: ["action-download"],
                classes: ["relative"],
                icon: "ArrowBigDown",
                intent: "primary"
            });

            // Заменяем элемент кнопки
            downloadPlaceholder?.replaceWith(downloadButton.dom);

            // Логика отображения иконок
            if (current.__local_uri__) {
                downloadButton.setIcon("File");
            } else if (data.temp_id) {
                downloadButton.setIcon("File");
            } else {
                downloadButton.setIcon("ArrowBigDown");
            }

        } catch (error) {
            Logger.error("Setup Error:", error);
        }

    }

    /**
     * ***************************************************************************
     * Обработчики.
     * ***************************************************************************
     */
    function actions(): void {

        // Клик по кнопке — скачивание
        downloadButton?.dom?.addEventListener("click", async (event) => {
            event.stopPropagation();
            event.preventDefault();
            await initDownload();
        });

        // ======================

        // Конекстное меню или скачивание
        let controller = new GestureController(element, {
            threshold: 5,
            onContextMenu: (event) => {
                event.preventDefault();
                if (!IsMobile.get()) {
                    event.stopPropagation();
                    documentContextMenuHandler(event, { initDownload });
                }
            },
            tap: {
                longTapTimeout: 500,
                onTap: async (event) => {

                    // Кнопка скачивания обрабатывает свой click: tap стартовал бы
                    // второе скачивание вслед за click
                    const target = event.target instanceof Element ? event.target : null;
                    if (target?.closest("[action-download]")) return;

                    await initDownload();
                },
                onLongTap: (event) => {

                    // Если мобильная версия
                    if (IsMobile.get()) {
                        if (event.cancelable) event.preventDefault();
                        event.stopPropagation();
                        documentContextMenuHandler(event, { initDownload });
                    }

                }
            }
        });

    }

    /**
     * ***************************************************************************
     * Скачивание документа нативным загрузчиком платформы.
     * ***************************************************************************
     */
    async function initDownload(): Promise<void> {

        // Скачивание привязано к документу на сервере: без id URL не построить
        if (current.id === undefined || current.id === null) return;

        PlatformBridge.downloadFile({
            document_id: current.id,
            file_token: current.token,
            file_name: current.file_name || current.name,
            mime: current.mime_type
        });

    }

    // Создаем DOM-элемент из шаблона
    const element = template();

    // Записываем ссылку на dom элемент
    if (!data.__domElements__) {
        data.__domElements__ = [];
    }
    data.__domElements__.push(element);

    // Функции обновления и чтения данных (хуки для загрузчика)
    data.__update__ = (next) => setup(next);
    data.__getData__ = () => current;

    // Устанавливаем начальные данные
    setup(data);

    // Прикрепляем обработчики событий
    actions();

    // Возвращаем сам элемент для вставки в DOM
    return element;

}
