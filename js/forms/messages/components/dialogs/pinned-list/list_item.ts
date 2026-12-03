// Импортируем utils
import { Logger } from "../../../../../utils/logs/logger.js";

// Импортируем components
import { Buttons } from "../../../../../components/buttons.js";
import { attachmentStrip } from "../../functions/attachment_strip.js";

// Импортируем functions
import { goPointMessageHistory } from "../../../functions/go_point_message_hystory.js";
import { canPinMessages } from "../../functions/can_pin_messages.js";

// Импортируем handlers
import { unpinItemHandler } from "./handlers/unpin.js";

// Импортируем типы
import type { MessageRecord } from "../../../types.js";
import type { PinnedListDialog } from "./index.js";

/**
 * ***************************************************************************
 * createPinnedListItem - строка списка закреплённых: автор и превью
 * сообщения, переход к сообщению по тапу, кнопка открепления (при праве
 * закрепления).
 * @param dialog - Диалог списка закреплённых.
 * @param data - Данные закреплённого сообщения.
 * @returns DOM-элемент строки.
 * ***************************************************************************
 */
export function createPinnedListItem(dialog: PinnedListDialog, data: MessageRecord): HTMLElement {

    // Мы используем DOMParser для создания DOM без innerHTML
    // invariant: корневой .pinned-item входит в сам шаблон — querySelector
    // с текстовым HTML всегда находит его
    const element = new DOMParser().parseFromString(`

        <div class="pinned-item flex flex-row gap-2 items-center min-h-[44px] p-2 rounded-md cursor-pointer hover:bg-[var(--color-black)]/5 active:bg-[var(--color-black)]/10 dark:hover:bg-white/5 dark:active:bg-white/10">
            <div class="flex flex-col flex-1 min-w-0 gap-0">
                <span data-display-name class="font-semibold text-sm truncate"></span>
                <div class="flex flex-col min-w-0 w-full">
                    <div data-media class="flex flex-row gap-1 empty:hidden overflow-hidden"></div>
                    <span data-text class="truncate text-sm text-secondary"></span>
                </div>
            </div>
            ${Buttons.transparent({ shape: "circle", attributes: ["action-unpin"], classes: ["hidden", "min-h-11", "min-w-11"], icon: "pinned-off" })}
        </div>

    `, "text/html").querySelector<HTMLElement>(".pinned-item")!;

    try {

        // Сборка превью: имя автора, текст либо подпись типа вложения
        const displayName = element.querySelector("[data-display-name]");
        const text = element.querySelector("[data-text]");
        const media = element.querySelector("[data-media]");
        attachmentStrip(data, { displayName, text, media }, { localeScope: "reply" });

        // Кнопка открепления — только при праве закрепления (условия те же,
        // что у пунктов контекстного меню сообщения)
        const unpin = element.querySelector<HTMLElement>("[action-unpin]");
        if (unpin && canPinMessages(dialog.form.channel)) unpin.classList.remove("hidden");

        // Тап по строке — переход к сообщению
        element.addEventListener("click", () => {
            dialog.modal?.close();
            void goPointMessageHistory({ form: dialog.form, data, element });
        });

        // Открепление не должно открывать сообщение
        unpin?.addEventListener("click", (event) => {
            event.stopPropagation();
            void unpinItemHandler(dialog, data, element);
        });

    } catch (error) {
        Logger.error("[app][messages][pinned-list-item]:", error);
    }

    return element;

}
