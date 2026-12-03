/**
 * ***************************************************************************
 * PLACEHOLDER - размытая LQIP-подложка под загружающейся картинкой.
 *
 * Узел с фоном из metadata.placeholder (data-URI размытого превью): виден
 * сразу, пока основная картинка грузится, и прячется после её загрузки.
 * Там, где картинки нет (кадр видео, обложка аудио), подложка остаётся
 * мягкой заглушкой. Без LQIP подложка не создаётся — место показа ведёт
 * себя как раньше.
 * ***************************************************************************
 */
export class Placeholder {

    // Базовые классы узла: подложка под контентом, без display-утилит —
    // скрытие переключается парой hidden (см. hide/show)
    static #baseStyles = "absolute inset-0 bg-cover bg-center bg-no-repeat pointer-events-none";

    /** DOM-узел подложки. */
    readonly element: HTMLElement;

    /**
     * ***************************************************************************
     * constructor - создаёт узел подложки с фоном из LQIP.
     * @param {string | null} [lqip] - LQIP (data-URI webp из metadata.placeholder).
     * @param {string[]} [classes] - Дополнительные классы узла.
     * ***************************************************************************
     */
    constructor(lqip?: string | null | undefined, classes: string[] = []) {

        const element = document.createElement("div");
        element.classList.add(...Placeholder.#normalize(Placeholder.#baseStyles));
        element.classList.add(...classes.filter(Boolean));
        element.setAttribute("aria-hidden", "true");
        element.setAttribute("data-lqip", "");

        this.element = element;
        this.setLqip(lqip);

    }

    /**
     * ***************************************************************************
     * Геттеры.
     * ***************************************************************************
     */
    get dom() { return this.element; }
    /** Внешний HTML узла. */
    get html() { return this.element.outerHTML; }

    /** Умное приведение к строке для шаблонных литералов. */
    toString() { return this.html; }

    /**
     * ***************************************************************************
     * setLqip - установить или заменить фон подложки.
     * @param {string | null} [lqip] - LQIP (data-URI) либо null (фон убирается).
     * ***************************************************************************
     */
    setLqip(lqip?: string | null): void {

        // data-URI допустим inline-фоном: это картинка, а не жёсткий цвет
        this.element.style.backgroundImage = lqip ? `url("${lqip}")` : "";

    }

    /**
     * ***************************************************************************
     * hide - скрыть подложку (вызывается после загрузки основной картинки).
     * ***************************************************************************
     */
    hide(): void {

        this.element.classList.add("hidden");

    }

    /**
     * ***************************************************************************
     * show - показать подложку.
     * ***************************************************************************
     */
    show(): void {

        this.element.classList.remove("hidden");

    }

    /**
     * ***************************************************************************
     * asBackground - LQIP фоном самой картинки: для мест, где картинка
     * непрозрачна ещё до загрузки (собственный фон либо постер видео) и
     * узел-подложка оказался бы под ней. Фон виден сквозь незагруженное
     * содержимое и перекрывается им после загрузки.
     * @param {HTMLElement | null} image - Картинка (img либо video).
     * @param {string | null} [lqip] - LQIP из metadata.placeholder; null — фон убирается.
     * ***************************************************************************
     */
    static asBackground(image: HTMLElement | null, lqip?: string | null | undefined): void {

        if (!image) return;

        // data-URI допустим inline-фоном: это картинка, а не жёсткий цвет
        image.style.backgroundImage = lqip ? `url("${lqip}")` : "";
        image.style.backgroundSize = "cover";

    }

    /**
     * ***************************************************************************
     * remove - убрать подложку картинки (при замене картинки или переходе
     * на акроним/иконку).
     * @param {HTMLElement | null} image - Картинка, чья подложка убирается.
     * ***************************************************************************
     */
    static remove(image: HTMLElement | null): void {

        const previous = image?.previousElementSibling;
        if (previous?.hasAttribute("data-lqip")) previous.remove();

    }

    /**
     * ***************************************************************************
     * underImage - подложка под картинку: вставляет узел перед картинкой
     * (слой под ней) и прячет после её загрузки. Одна картинка — одна
     * подложка: предыдущая убирается. При ошибке загрузки и при отсутствии
     * картинки подложка остаётся мягкой заглушкой.
     * @param {HTMLElement | null} image - Картинка (img либо video), под которой ложится подложка.
     * @param {string | null} [lqip] - LQIP из metadata.placeholder; без него подложки нет.
     * @param {string[]} [classes] - Дополнительные классы узла.
     * @returns {Placeholder | null} - Экземпляр подложки либо null (LQIP нет).
     * ***************************************************************************
     */
    static underImage(image: HTMLElement | null, lqip?: string | null | undefined, classes: string[] = []): Placeholder | null {

        // Одна картинка — одна подложка: предыдущую убираем
        Placeholder.remove(image);

        if (!image || !lqip) return null;

        const parent = image.parentElement;
        if (!parent) return null;

        const placeholder = new Placeholder(lqip, classes);
        parent.insertBefore(placeholder.element, image);

        // Подложка живёт до готовности картинки; ошибка загрузки её не прячет
        const hide = () => placeholder.hide();
        if (image instanceof HTMLVideoElement) {
            image.addEventListener("loadeddata", hide, { once: true });
        } else {
            image.addEventListener("load", hide, { once: true });
        }

        return placeholder;

    }

    /**
     * ***************************************************************************
     * Нормализация строки классов в массив токенов.
     * Убирает пустые токены — защита от DOMException при classList.add.
     * @param {string} value - Строка классов.
     * @returns {string[]} - Массив валидных токенов.
     * ***************************************************************************
     */
    static #normalize(value: string): string[] {
        return value.trim().split(/\s+/).filter(Boolean);
    }

}
