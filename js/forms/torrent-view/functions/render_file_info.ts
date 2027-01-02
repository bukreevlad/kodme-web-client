// Импортируем сторонние пакеты
import { OverlayScrollbars } from "overlayscrollbars";

// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { Icons } from "../../../utils/icons.js";
import { formatBytes } from "../../../utils/string/format_bytes.js";
import { getStorageImageSource } from "../../../utils/media/torrent_image.js";
import { DurationFormatter } from "../../../utils/date/duration_formatter.js";

// Импортируем components
import { createStatChip } from "../../broadcast-play/functions/stat_chip.js";

// Импортируем functions
import { initFileTree } from "./file_tree_controller.js";

// Импортируем типы
import type { TorrentView } from "../index.js";
import type { TorrentTmdbCast, TorrentTmdbMeta } from "../../video/types.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Отрисовка информации о торренте в форме просмотра: имя, мета-строка
 * (статус · размер · дата добавления), карточка TMDB и дерево файлов с
 * переключением воспроизведения.
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function renderFileInfo(form: TorrentView): void {

    try {

        // Элементы заполняются из шаблона — без него нечего настраивать
        const tpl = form.tpl;
        if (!tpl) return;

        const torrent = form.torrent;

        // Имя и мета-строка: статус, размер и дата — отдельными элементами,
        // чтобы смена языка переписывала переведённые части
        const name = tpl.querySelector(":scope [data-name]");
        if (name) name.textContent = torrent.name;

        const status = tpl.querySelector(":scope [data-status]");
        const size = tpl.querySelector(":scope [data-size]");
        const date = tpl.querySelector(":scope [data-date]");
        if (status) status.textContent = t(`forms.video.torrents.statuses.${torrent.status}`);
        if (size) size.textContent = formatBytes(torrent.total_size);
        if (date) date.textContent = torrent.created_at ? new Date(torrent.created_at).toLocaleDateString() : "";

        // Дерево файлов торрента: видео, аудио и субтитры
        if (!tpl.querySelector(":scope [data-files]")) return;
        initFileTree(form);

        // Пилюли медиаданных (заполняются по мере появления данных пробы)
        renderMediaChips(form);

        // Карточка фильма (TMDB): пилюли, описание и постер
        renderTmdb(form);

    } catch (error) {
        Logger.error(error);
    }

}

/**
 * ***************************************************************************
 * Отрисовка карточки фильма из TMDB: пилюли (год, рейтинг, длительность,
 * жанры), описание, создатели, актёры, дополнительная информация и ссылки.
 * Старые карточки без новых полей отрисовываются в прежнем объёме.
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function renderTmdb(form: TorrentView): void {

    try {

        const tpl = form.tpl;
        const block = tpl?.querySelector<HTMLElement>(":scope [data-tmdb-block]");
        const meta = form.torrent.tmdb_meta;
        if (!tpl || !block) return;

        // Метаданных нет — блоки TMDB остаются скрытыми
        if (!meta) {
            block.classList.add("hidden");
            tpl.querySelector<HTMLElement>(":scope [data-tmdb-cast-section]")?.classList.add("hidden");
            tpl.querySelector<HTMLElement>(":scope [data-tmdb-details-section]")?.classList.add("hidden");
            tpl.querySelector<HTMLElement>(":scope [data-tmdb]")?.replaceChildren();
            tpl.querySelector<HTMLElement>(":scope [data-tmdb-age]")?.classList.add("hidden");
            setOptionalText(tpl.querySelector<HTMLElement>(":scope [data-tmdb-original]"), null);
            setOptionalText(tpl.querySelector<HTMLElement>(":scope [data-tmdb-tagline]"), null);
            return;
        }

        // Пилюли карточки: год, рейтинг, длительность и жанры
        const chips = tpl.querySelector<HTMLElement>(":scope [data-tmdb]");
        if (chips) {
            chips.replaceChildren();

            const items: { iconName: string; value: string }[] = [];
            if (meta.year) items.push({ iconName: "Calendar", value: meta.year });
            if (meta.vote_average) items.push({ iconName: "Star", value: String(meta.vote_average) });
            if (meta.runtime_minutes && meta.runtime_minutes > 0) {
                items.push({ iconName: "Clock", value: formatRuntime(meta.runtime_minutes) });
            }
            if (meta.genres.length > 0) items.push({ iconName: "Tag", value: meta.genres.join(", ") });

            for (const item of items) {
                chips.appendChild(createStatChip(item).element);
            }
        }

        // Возрастной рейтинг рядом с названием
        const age = tpl.querySelector<HTMLElement>(":scope [data-tmdb-age]");
        const ageValue = tpl.querySelector<HTMLElement>(":scope [data-tmdb-age-value]");
        if (age && ageValue) {
            const certification = meta.certification?.trim() ?? "";
            ageValue.textContent = certification;
            age.classList.toggle("hidden", !certification);
        }

        // Оригинальное название и слоган
        setOptionalText(
            tpl.querySelector<HTMLElement>(":scope [data-tmdb-original]"),
            meta.original_title && meta.original_title !== meta.title ? meta.original_title : null
        );
        setOptionalText(tpl.querySelector<HTMLElement>(":scope [data-tmdb-tagline]"), meta.tagline ?? null);

        // Описание фильма
        const overview = meta.overview?.trim() ?? "";
        const about = tpl.querySelector<HTMLElement>(":scope [data-tmdb-about]");
        if (about) about.textContent = overview;
        tpl.querySelector<HTMLElement>(":scope [data-tmdb-overview-wrap]")?.classList.toggle("hidden", !overview);

        // Постер: из хранилища (S3), старый TMDB URL — фолбэк
        const poster = tpl.querySelector<HTMLElement>(":scope [data-poster]");
        const posterSource = getStorageImageSource(form.torrent.poster, 400);
        const posterUrl = posterSource?.url ?? meta.poster_url;
        if (poster && posterUrl) {
            poster.replaceChildren();
            poster.style.backgroundImage = posterSource?.placeholder ? `url("${posterSource.placeholder}")` : "";
            poster.style.backgroundSize = "cover";
            poster.style.backgroundPosition = "center";
            const image = document.createElement("img");
            image.src = posterUrl;
            image.alt = meta.title ?? "";
            image.loading = "lazy";
            image.className = "absolute inset-0 w-full h-full object-cover";
            image.addEventListener("load", () => { poster.style.backgroundImage = ""; });
            image.addEventListener("error", () => {
                const fallback = meta.poster_url;
                if (fallback && image.getAttribute("src") !== fallback) {
                    image.src = fallback;
                    return;
                }
                image.remove();
            });
            poster.appendChild(image);
        }

        // Создатели, актёры, дополнительная информация и внешние ссылки
        renderCrew(tpl, meta);
        renderCast(form, meta.cast ?? []);
        renderFacts(tpl, meta);
        renderLinks(tpl, meta);

        block.classList.remove("hidden");

    } catch (error) {
        Logger.error(error);
    }

}

/**
 * ***************************************************************************
 * Приватное: установка необязательного текста с показом/скрытием элемента.
 * @param element - Целевой элемент.
 * @param text - Текст (null или пустой — скрыть).
 * ***************************************************************************
 */
function setOptionalText(element: HTMLElement | null, text: string | null): void {

    if (!element) return;
    const value = text?.trim() ?? "";
    element.textContent = value;
    element.classList.toggle("hidden", !value);

}

/**
 * ***************************************************************************
 * Приватное: создатели фильма (режиссёр, сценарий, композитор) пилюлями
 * в общем стиле карточки (createStatChip).
 * @param tpl - Шаблон формы.
 * @param meta - Метаданные TMDB.
 * ***************************************************************************
 */
function renderCrew(tpl: HTMLElement, meta: TorrentTmdbMeta): void {

    const wrapper = tpl.querySelector<HTMLElement>(":scope [data-tmdb-crew]");
    const list = tpl.querySelector<HTMLElement>(":scope [data-tmdb-crew-list]");
    if (!wrapper || !list) return;

    list.replaceChildren();

    const groups: { label: string; iconName: string; name: string; values: string[] }[] = [
        { label: t("forms.torrent_view.director"), iconName: "movie", name: "director", values: meta.directors ?? [] },
        { label: t("forms.torrent_view.writers"), iconName: "writing", name: "writers", values: meta.writers ?? [] },
        { label: t("forms.torrent_view.composers"), iconName: "music", name: "composers", values: meta.composers ?? [] }
    ];

    for (const group of groups) {
        const names = group.values.filter(name => name.trim().length > 0);
        if (names.length === 0) continue;

        const chip = createStatChip({
            iconName: group.iconName,
            value: `${group.label}: ${names.join(", ")}`,
            name: group.name
        });
        chip.element.setAttribute("data-chip-crew", "");
        list.appendChild(chip.element);
    }

    wrapper.classList.toggle("hidden", list.childElementCount === 0);

}

/**
 * ***************************************************************************
 * Приватное: лента актёров с фото, именами и ролями. Горизонтальный скролл —
 * через OverlayScrollbars (как у панелей и вкладок).
 * @param form - Экземпляр формы.
 * @param cast - Актёры из TMDB.
 * ***************************************************************************
 */
function renderCast(form: TorrentView, cast: TorrentTmdbCast[]): void {

    const tpl = form.tpl;
    if (!tpl) return;

    const section = tpl.querySelector<HTMLElement>(":scope [data-tmdb-cast-section]");
    const scroll = tpl.querySelector<HTMLElement>(":scope [data-tmdb-cast-scroll]");
    const container = tpl.querySelector<HTMLElement>(":scope [data-tmdb-cast]");
    if (!section || !scroll || !container) return;

    container.replaceChildren();
    for (const actor of cast) {
        if (!actor.name?.trim()) continue;
        container.appendChild(createCastCard(actor));
    }

    if (container.childElementCount === 0) {
        section.classList.add("hidden");
        form.osCastScrollInstance?.destroy();
        form.osCastScrollInstance = null;
        return;
    }

    section.classList.remove("hidden");

    // Инстанс создаётся после показа секции: иначе ширина его viewport — 0
    if (!form.osCastScrollInstance) {
        form.osCastScrollInstance = OverlayScrollbars(scroll, {
            // Полоса видна, пока курсор над лентой (иначе autoHide="scroll"
            // прячет её, и горизонтальность скролла неочевидна)
            scrollbars: { autoHide: "leave" },
            overflow: { x: "scroll", y: "hidden" }
        });
    }

    // Колесо мыши/трекпад: вертикальный скролл переводим в горизонтальный
    if (!scroll.dataset.castScrollBound) {
        scroll.dataset.castScrollBound = "1";
        scroll.addEventListener("wheel", (event: WheelEvent) => castScrollHandler(event, form), { passive: false });
    }

    form.osCastScrollInstance.update(true);

}

/**
 * ***************************************************************************
 * Приватное: горизонтальная прокрутка ленты актёров колесом мыши или
 * трекпадом. Если лента не переполнена, событие не перехватывается —
 * страница прокручивается вертикально как обычно.
 * @param event - Событие колесика.
 * @param form - Экземпляр формы.
 * @returns void.
 * ***************************************************************************
 */
function castScrollHandler(event: WheelEvent, form: TorrentView): void {

    try {

        const raw = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
        if (!raw) return;

        const viewport = form.osCastScrollInstance?.elements().viewport;
        if (!viewport || viewport.scrollWidth <= viewport.clientWidth) return;

        event.preventDefault();

        // deltaMode: 0 — пиксели, 1 — строки, 2 — страницы
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientWidth : 1;
        const maxLeft = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
        const next = Math.max(0, Math.min(maxLeft, viewport.scrollLeft + raw * unit * 1.25));
        viewport.scrollTo({ left: next, behavior: "auto" });

    } catch (error) {
        Logger.error(error);
    }

}

/**
 * ***************************************************************************
 * Приватное: карточка актёра в ленте (фото, имя, роль).
 * @param actor - Актёр из TMDB.
 * @returns DOM-элемент карточки.
 * ***************************************************************************
 */
function createCastCard(actor: TorrentTmdbCast): HTMLElement {

    const card = document.createElement("div");
    card.setAttribute("data-cast-card", "");

    const photo = document.createElement("div");
    photo.setAttribute("data-cast-photo", "");
    const fallback = Icons.icon("user", { settings: { size: 24 } });
    if (fallback) photo.appendChild(fallback);

    const storagePhoto = getStorageImageSource(actor.photo, 400);
    const photoUrl = storagePhoto?.url ?? actor.profile_url;
    if (storagePhoto?.placeholder) {
        photo.style.backgroundImage = `url("${storagePhoto.placeholder}")`;
        photo.style.backgroundSize = "cover";
        photo.style.backgroundPosition = "center";
    }

    if (photoUrl) {
        const image = document.createElement("img");
        image.src = photoUrl;
        image.alt = actor.name;
        image.loading = "lazy";
        image.decoding = "async";
        image.draggable = false;
        image.addEventListener("load", () => { photo.style.backgroundImage = ""; });
        image.addEventListener("error", () => {
            const profileUrl = actor.profile_url;
            if (storagePhoto && profileUrl && image.getAttribute("src") !== profileUrl) {
                image.src = profileUrl;
                return;
            }
            image.remove();
        });
        photo.appendChild(image);
    }

    const name = document.createElement("span");
    name.setAttribute("data-cast-name", "");
    name.textContent = actor.name;

    card.append(photo, name);

    const character = actor.character?.trim() ?? "";
    if (character) {
        const role = document.createElement("span");
        role.setAttribute("data-cast-role", "");
        role.textContent = character;
        card.appendChild(role);
    }

    return card;

}

/**
 * ***************************************************************************
 * Приватное: факты о фильме блоками (премьера, страны, языки, студии,
 * голоса): подпись блока сверху, значения — пилюлями. Каждая страна, язык
 * и студия — отдельная пилюля.
 * @param tpl - Шаблон формы.
 * @param meta - Метаданные TMDB.
 * ***************************************************************************
 */
function renderFacts(tpl: HTMLElement, meta: TorrentTmdbMeta): void {

    const section = tpl.querySelector<HTMLElement>(":scope [data-tmdb-details-section]");
    const list = tpl.querySelector<HTMLElement>(":scope [data-tmdb-facts-list]");
    if (!section || !list) return;

    list.replaceChildren();

    const blocks: { label: string; items: { iconName: string; value: string; name: string }[] }[] = [];

    const release = formatDate(meta.release_date ?? null);
    if (release) {
        blocks.push({
            label: t("forms.torrent_view.released"),
            items: [{ iconName: "calendar", value: release, name: "released" }]
        });
    }

    const countries = (meta.countries ?? [])
        .map(country => country.trim())
        .filter(Boolean);
    if (countries.length > 0) {
        blocks.push({
            label: t("forms.torrent_view.countries"),
            items: countries.map(country => ({ iconName: "map-pin", value: country, name: "country" }))
        });
    }

    const languages = (meta.languages ?? [])
        .map(language => language.trim())
        .filter(Boolean);
    if (languages.length > 0) {
        blocks.push({
            label: t("forms.torrent_view.languages"),
            items: languages.map(language => ({ iconName: "language", value: language, name: "language" }))
        });
    }

    const companies = (meta.companies ?? [])
        .map(company => company.trim())
        .filter(Boolean);
    if (companies.length > 0) {
        blocks.push({
            label: t("forms.torrent_view.companies"),
            items: companies.map(company => ({ iconName: "building", value: company, name: "company" }))
        });
    }

    if (meta.vote_count && meta.vote_count > 0) {
        blocks.push({
            label: t("forms.torrent_view.votes"),
            items: [{
                iconName: "users",
                value: new Intl.NumberFormat().format(meta.vote_count),
                name: "votes"
            }]
        });
    }

    for (const block of blocks) {
        const group = document.createElement("div");
        group.className = "flex flex-col gap-1 min-w-0";

        const label = document.createElement("span");
        label.className = "text-xs text-muted";
        label.textContent = block.label;

        const values = document.createElement("div");
        values.className = "flex flex-row flex-wrap gap-1 items-center";
        for (const item of block.items) {
            const chip = createStatChip({
                iconName: item.iconName,
                value: item.value,
                name: item.name
            });
            chip.element.setAttribute("data-chip-fact", "");
            values.appendChild(chip.element);
        }

        group.append(label, values);
        list.appendChild(group);
    }

    section.classList.toggle("hidden", blocks.length === 0);

}

/**
 * ***************************************************************************
 * Приватное: внешние ссылки IMDb и TMDB (без трейлеров).
 * @param tpl - Шаблон формы.
 * @param meta - Метаданные TMDB.
 * ***************************************************************************
 */
function renderLinks(tpl: HTMLElement, meta: TorrentTmdbMeta): void {

    const wrapper = tpl.querySelector<HTMLElement>(":scope [data-tmdb-links]");
    const items = tpl.querySelector<HTMLElement>(":scope [data-tmdb-link-items]");
    if (!wrapper || !items) return;

    items.replaceChildren();

    const imdbId = meta.imdb_id?.trim() ?? "";
    if (imdbId) {
        items.appendChild(createExternalLink(
            `https://www.imdb.com/title/${encodeURIComponent(imdbId)}/`,
            t("forms.torrent_view.imdb")
        ));
    }
    if (typeof meta.tmdb_id === "number") {
        items.appendChild(createExternalLink(
            `https://www.themoviedb.org/movie/${meta.tmdb_id}?language=ru`,
            t("forms.torrent_view.tmdb")
        ));
    }

    wrapper.classList.remove("hidden");

}

/**
 * ***************************************************************************
 * Приватное: внешняя ссылка-кнопка с иконкой.
 * @param url - Адрес.
 * @param label - Подпись.
 * @returns DOM-элемент ссылки.
 * ***************************************************************************
 */
function createExternalLink(url: string, label: string): HTMLAnchorElement {

    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    const icon = Icons.icon("external-link");
    if (icon) link.appendChild(icon);

    const text = document.createElement("span");
    text.textContent = label;
    link.appendChild(text);

    return link;

}

/**
 * ***************************************************************************
 * Приватное: длительность фильма в человекочитаемый вид (2 ч 05 мин).
 * @param minutes - Длительность, минут.
 * @returns Строка длительности.
 * ***************************************************************************
 */
function formatRuntime(minutes: number): string {

    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    const minutesLabel = t("forms.torrent_view.minutes_short");
    if (hours <= 0) return `${rest} ${minutesLabel}`;

    return `${hours} ${t("forms.torrent_view.hours_short")} ${String(rest).padStart(2, "0")} ${minutesLabel}`;

}

/**
 * ***************************************************************************
 * Приватное: дата премьеры в локализованный вид.
 * @param value - Дата ISO (YYYY-MM-DD).
 * @returns Локализованная дата либо null.
 * ***************************************************************************
 */
function formatDate(value: string | null): string | null {

    if (!value) return null;
    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });

}

/**
 * ***************************************************************************
 * Отрисовка пилюль медиаданных активного файла: длительность, разрешение,
 * кодеки, размер и контейнер (пилюли — как у статистики трансляций,
 * см. broadcast-play/functions/stat_chip).
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function renderMediaChips(form: TorrentView): void {

    try {

        const container = form.tpl?.querySelector<HTMLElement>(":scope [data-media-info]");
        const file = form.file;
        if (!container || !file) return;

        const media = file.video_meta;

        // Данные пилюль: известное на текущий момент о файле
        const chips: { iconName: string; value: string }[] = [];

        const durationMs = file.duration_ms ?? media?.duration_ms ?? null;
        if (durationMs) {
            chips.push({
                iconName: "Clock",
                value: new DurationFormatter(durationMs).getFormattedDuration({ includeDays: false })
            });
        }

        if (media?.width && media?.height) {
            chips.push({ iconName: "ScreenShare", value: `${media.width}×${media.height}` });
        }

        if (media?.video_codec) chips.push({ iconName: "movie", value: media.video_codec });

        if (media?.audio_codec) {
            chips.push({ iconName: "volume", value: `${media.audio_codec} ${formatChannels(media.audio_channels)}`.trim() });
        }

        chips.push({ iconName: "database", value: formatBytes(file.size) });

        const extension = file.path.split(".").pop()?.toUpperCase();
        if (extension && extension !== file.path.toUpperCase()) {
            chips.push({ iconName: "file", value: extension });
        }

        // Собираем пилюли в контейнер
        container.replaceChildren();
        for (const chip of chips) {
            container.appendChild(createStatChip(chip).element);
        }

    } catch (error) {
        Logger.error(error);
    }

}

/**
 * ***************************************************************************
 * Приватное: аудиоканалы в обозначение раскладки (6 → "5.1").
 * @param channels - Количество каналов (null — неизвестно).
 * @returns Обозначение раскладки.
 * ***************************************************************************
 */
function formatChannels(channels: number | null | undefined): string {

    const layouts: Record<number, string> = { 1: "1.0", 2: "2.0", 6: "5.1", 8: "7.1" };
    return channels ? (layouts[channels] ?? `${channels}ch`) : "";

}
