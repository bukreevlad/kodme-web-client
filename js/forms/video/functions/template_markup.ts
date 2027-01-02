// Импортируем config формы
import { VIDEO_TABS } from "../config/tabs.js";

// Импортируем components
import { EmptyState } from "../../../components/empty_state.js";

// Импортируем i18n
import { I18n, t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Разметка вкладок и панелей формы «Видео».
 *
 * Три вкладки: трансляции (существующий список), видео и плейлисты.
 * У каждой панели свой список и своё пустое состояние — активную панель
 * переключает компонент Tabs (см. index.ts), видимость панелей он же.
 *
 * @returns Разметка вкладок и панелей.
 * ***************************************************************************
 */
export function tabsMarkup(): string {

    return VIDEO_TABS.map((tab) => `
        <li data-target="${tab.id}" class="item flex flex-row flex-1 justify-center flex-shrink-0 gap-2 p-2 items-center transition-colors duration-150 cursor-pointer border-b-[3px] border-transparent hover:border-[var(--text-muted)] hover:text-[var(--text-color)] [&.active]:border-[var(--color-brand)] [&.active]:text-[var(--text-color)] [&.active]:font-semibold [&.active:hover]:border-[var(--color-brand)]">
            <span class="flex flex-row gap-2 items-center font-semibold text-sm text-center">${I18n.tree.forms.video?.tabs?.[tab.id] ?? ""}</span>
        </li>
    `).join("");

}

/**
 * ***************************************************************************
 * Разметка панелей вкладок: список (сетка карточек) и пустое состояние.
 *
 * Сетка одинакова у всех панелей; пустое состояние каждого списка живёт
 * внутри своей панели — узлы находятся скоупом по панели (см. index.ts).
 *
 * @returns Разметка панелей.
 * ***************************************************************************
 */
export function panesMarkup(): string {

    return VIDEO_TABS.map((tab) => {

        // Торренты — постеры 2:3: сетка плотнее (5–6 в ряд на широких
        // экранах), иначе карточки слишком высокие и список долго листать
        const listColumns = tab.id === "torrents"
            ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
            : "grid-cols-1 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

        return `
        <div class="item flex flex-col gap-0 w-full h-full" data-target="${tab.id}">
            <div data-list="${tab.id}" class="grid ${listColumns} gap-2 p-2 w-full"></div>
            ${emptyMarkup(tab.id)}
        </div>
    `;

    }).join("");

}

/**
 * ***************************************************************************
 * Приватное: пустое состояние конкретной вкладки.
 * @param id - Идентификатор вкладки.
 * @returns HTML пустого состояния.
 * ***************************************************************************
 */
function emptyMarkup(id: string): string {

    // У каждой вкладки свой ключ: у трансляций есть действие создания,
    // у видео и плейлистов кнопки добавляются вместе с формами загрузки
    if (id === "casts") {
        return EmptyState.create({
            title: t("forms.video.empty_casts.title"),
            description: t("forms.video.empty_casts.desc"),
            icon: "video",
            compact: true,
            attributes: ["data-empty"],
            classes: ["hidden", "flex-1"],
            action: {
                text: t("forms.video.empty_casts.create"),
                icon: "plus",
                attributes: ["action-create-cast"]
            }
        }).html;
    }

    if (id === "torrents") {
        return EmptyState.create({
            title: t("forms.video.empty_torrents.title"),
            description: t("forms.video.empty_torrents.desc"),
            icon: "download",
            compact: true,
            attributes: ["data-empty"],
            classes: ["hidden", "flex-1"],
            action: {
                text: t("forms.video.empty_torrents.action"),
                icon: "plus",
                attributes: ["action-add-torrent"]
            }
        }).html;
    }

    if (id === "videos") {
        return EmptyState.create({
            title: t("forms.video.empty_videos.title"),
            description: t("forms.video.empty_videos.desc"),
            icon: "video",
            compact: true,
            attributes: ["data-empty"],
            classes: ["hidden", "flex-1"],
            action: {
                text: t("forms.video.empty_videos.action"),
                icon: "plus",
                attributes: ["action-upload-video"]
            }
        }).html;
    }

    return EmptyState.create({
        title: t("forms.video.empty_playlists.title"),
        description: t("forms.video.empty_playlists.desc"),
        icon: "list",
        compact: true,
        attributes: ["data-empty"],
        classes: ["hidden", "flex-1"],
        action: {
            text: t("forms.video.empty_playlists.action"),
            icon: "plus",
            attributes: ["action-create-playlist"]
        }
    }).html;

}
