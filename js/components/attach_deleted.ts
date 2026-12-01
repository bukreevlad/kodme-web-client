// Импортируем utils
import * as AttachClassifier from "../utils/messages/attach_classifier.js";
import { Icons } from "../utils/icons.js";
import { applyAspectRatio } from "../utils/media/apply_aspect_ratio.js";
import { t } from "../utils/i18n/index.js";

// Импортируем components
import { Toast } from "./toast.js";

/**
 * Вид контента удалённого вложения.
 */
export type DeletedAttachKind = "image" | "video" | "video_note" | "audio" | "audio_note" | "document";

/**
 * Метадата вложения с удалённым файлом (поля, нужные заглушке).
 */
export type DeletedAttachMeta = {
    /** LQIP: data-URI размытого превью (переживает удаление файлов). */
    placeholder?: string | null | undefined;
    /** Оригинал: размеры для пропорций медиа-плитки. */
    original?: { width?: number | undefined; height?: number | undefined } | null | undefined;
    /** Теги аудиоконтейнера (название/исполнитель). */
    tags?: { title?: string | null | undefined; artist?: string | null | undefined } | null | undefined;
    [key: string]: unknown;
};

/**
 * Вложение с удалённым файлом (поля, нужные заглушке).
 */
export interface DeletedAttachData {

    /** Имя файла. */
    file_name?: string | undefined;

    /** Имя файла (алиас). */
    name?: string | undefined;

    /** Метадата (LQIP-плейсхолдер, размеры, теги аудио). */
    metadata?: DeletedAttachMeta | null | undefined;

    /** Прочие поля вложения. */
    [key: string]: unknown;

}

/**
 * ***************************************************************************
 * Признак вложения с удалённым файлом: у документа осталась метадата,
 * но самого файла в хранилище больше нет (токен не выдаётся).
 * @param attachment - Вложение.
 * @returns true, если файл удалён.
 * ***************************************************************************
 */
export function isDeletedAttach(attachment?: Record<string, unknown> | null): boolean {

    return attachment?.is_deleted === true;

}

/**
 * ***************************************************************************
 * Вид контента удалённого вложения по типу классификатора.
 * @param type - Тип вложения (классификатор).
 * @param isNote - Кружок или голосовое сообщение.
 * @returns Вид контента для заглушки.
 * ***************************************************************************
 */
export function resolveDeletedKind(type: string, isNote: boolean): DeletedAttachKind {

    if (type === AttachClassifier.ATTACH_TYPES.IMAGE) return "image";
    if (type === AttachClassifier.ATTACH_TYPES.VIDEO) return isNote ? "video_note" : "video";
    if (type === AttachClassifier.ATTACH_TYPES.AUDIO) return isNote ? "audio_note" : "audio";
    return "document";

}

/**
 * ***************************************************************************
 * createDeletedAttach - заглушка вложения с удалённым файлом.
 *
 * Показывает контент по метадате (размытый LQIP, имя, теги), но никакие
 * действия не начинаются: просмотр, воспроизведение и скачивание невозможны —
 * файла в хранилище больше нет. По клику — уведомление.
 * @param attachment - Вложение с флагом удалённого файла.
 * @param kind - Вид контента вложения.
 * @returns DOM-элемент заглушки.
 * ***************************************************************************
 */
export function createDeletedAttach(attachment: DeletedAttachData, kind: DeletedAttachKind): HTMLElement {

    // Имя и подпись зависят от вида контента
    const label = _label(kind);
    const name = attachment.metadata?.tags?.title ?? attachment.file_name ?? attachment.name ?? "";

    const element = (kind === "image" || kind === "video" || kind === "video_note")
        ? _mediaTemplate(attachment, kind, label, name)
        : _rowTemplate(kind, label, name);

    // Действия не начинаются: файла больше нет
    element.addEventListener("click", () => {
        Toast.warning(t("components.attach_deleted.unavailable"));
    });

    return element;

}

/**
 * ***************************************************************************
 * Подпись заглушки по виду контента.
 * @param kind - Вид контента вложения.
 * @returns Локализованная подпись.
 * ***************************************************************************
 */
function _label(kind: DeletedAttachKind): string {

    if (kind === "image") return t("components.attach_deleted.image");
    if (kind === "video") return t("components.attach_deleted.video");
    if (kind === "video_note") return t("components.attach_deleted.video_note");
    if (kind === "audio") return t("components.attach_deleted.audio");
    if (kind === "audio_note") return t("components.attach_deleted.audio_note");
    return t("components.attach_deleted.document");

}

/**
 * ***************************************************************************
 * Иконка заглушки по виду контента.
 * @param kind - Вид контента вложения.
 * @returns Название иконки.
 * ***************************************************************************
 */
function _icon(kind: DeletedAttachKind): string {

    if (kind === "image") return "photo";
    if (kind === "video" || kind === "video_note") return "video";
    if (kind === "audio" || kind === "audio_note") return "music";
    return "file";

}

/**
 * ***************************************************************************
 * Медиа-плитка заглушки (изображение/видео/кружок): размытый LQIP,
 * иконка и подпись.
 * @param attachment - Вложение.
 * @param kind - Вид контента вложения.
 * @param label - Подпись заглушки.
 * @param name - Название контента (пустое — подпись займёт его место).
 * @returns DOM-элемент плитки.
 * ***************************************************************************
 */
function _mediaTemplate(attachment: DeletedAttachData, kind: DeletedAttachKind, label: string, name: string): HTMLElement {

    const element = new DOMParser().parseFromString(`
        <div class="deleted-media relative flex flex-col items-center justify-center gap-1 rounded-sm overflow-hidden aspect-16/9 bg-[var(--second-bg)] cursor-pointer">
            <img data-lqip class="absolute inset-0 w-full h-full object-cover blur-lg scale-110" draggable="false" />
            <div class="absolute inset-0 bg-black/35"></div>
            <div class="relative z-1 flex flex-col items-center justify-center gap-1 px-3 text-center">
                <span data-icon class="text-white/80"></span>
                <span class="text-sm font-semibold text-white"></span>
            </div>
        </div>
    `, "text/html").querySelector<HTMLElement>(".deleted-media")!;

    // Размытый LQIP — единственный доступный вид контента после удаления файлов
    const lqip = element.querySelector<HTMLImageElement>(":scope [data-lqip]");
    if (lqip && attachment.metadata?.placeholder) {
        lqip.src = attachment.metadata.placeholder;
    } else {
        lqip?.classList.add("hidden");
    }

    const icon = element.querySelector<HTMLElement>(":scope [data-icon]");
    if (icon) icon.append(Icons.icon(_icon(kind), { settings: { size: 28 } }) ?? document.createTextNode(""));

    const text = element.querySelector<HTMLElement>(":scope .z-1 .text-sm");
    if (text) text.textContent = name && name !== label ? name : label;

    // Пропорции плитки — по метадате оригинала, как у живых вложений
    applyAspectRatio([element], attachment.metadata?.original?.width ?? undefined, attachment.metadata?.original?.height ?? undefined);

    return element;

}

/**
 * ***************************************************************************
 * Строка заглушки (аудио/голосовое/документ): иконка, имя и подпись.
 * @param kind - Вид контента вложения.
 * @param label - Подпись заглушки.
 * @param name - Название или имя файла (пустое — подпись займёт его место).
 * @returns DOM-элемент строки.
 * ***************************************************************************
 */
function _rowTemplate(kind: DeletedAttachKind, label: string, name: string): HTMLElement {

    const element = new DOMParser().parseFromString(`
        <div class="deleted-attach flex flex-row items-center gap-2 p-2 rounded-sm bg-[var(--second-bg)] cursor-pointer">
            <span class="flex items-center justify-center w-10 h-10 shrink-0 rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]"></span>
            <div class="flex flex-col min-w-0">
                <span class="text-sm font-semibold truncate"></span>
                <span class="text-xs text-secondary truncate"></span>
            </div>
        </div>
    `, "text/html").querySelector<HTMLElement>(".deleted-attach")!;

    const icon = element.querySelector<HTMLElement>(":scope >span");
    if (icon) icon.append(Icons.icon(_icon(kind), { settings: { size: 20 } }) ?? document.createTextNode(""));

    const title = element.querySelector<HTMLElement>(":scope .text-sm");
    const subtitle = element.querySelector<HTMLElement>(":scope .text-xs");
    if (title) title.textContent = name || label;
    if (subtitle) subtitle.textContent = name ? label : "";

    return element;

}
