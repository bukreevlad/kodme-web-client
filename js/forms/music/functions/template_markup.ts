// Импортируем config формы
import { MUSIC_TABS } from "../config/tabs.js";

// Импортируем components
import { EmptyState } from "../../../components/empty_state.js";

// Импортируем i18n
import { I18n, t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Разметка вкладок и панелей раздела «Музыка»: собирается по
 * `config/tabs.ts`, поэтому новая вкладка добавляется одной записью
 * в конфиг плюс ключом в `locales/ru.json`.
 *
 * Панели различаются типом списка: «Треки» — строки (flex-колонка),
 * «Плейлисты» — сетка карточек 1:1.
 *
 * @returns HTML вкладок и панелей.
 * ***************************************************************************
 */
export function tabsMarkup(): string {

    return MUSIC_TABS.map((tab) => `
        <li data-target="${tab.id}" class="item flex flex-row flex-1 justify-center flex-shrink-0 gap-2 p-2 items-center transition-colors duration-150 cursor-pointer border-b-[3px] border-transparent hover:border-[var(--text-muted)] hover:text-[var(--text-color)] [&.active]:border-[var(--color-brand)] [&.active]:text-[var(--text-color)] [&.active]:font-semibold [&.active:hover]:border-[var(--color-brand)]">
            <span class="flex flex-row gap-2 items-center font-semibold text-sm text-center">${I18n.tree.forms.music?.tabs?.[tab.id] ?? ""}</span>
        </li>
    `).join("");

}

/**
 * ***************************************************************************
 * Разметка панелей вкладок: список и пустое состояние своей вкладки.
 *
 * Активность первой панели выставляет `Tabs.activateTab` в `_onBeforeOpen` —
 * до загрузки данных. Узлы находятся скоупом по панели (см. index.ts).
 *
 * @returns HTML панелей.
 * ***************************************************************************
 */
export function panesMarkup(): string {

    return MUSIC_TABS.map((tab) => {
        const list = tab.id === "tracks"
            ? `<div data-list="tracks" class="flex flex-col gap-1 p-2 w-full"></div>`
            : `<div data-list="playlists" class="grid grid-cols-1 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 p-2 w-full"></div>`;
        return `
        <div class="item flex flex-col gap-0 w-full h-full" data-target="${tab.id}">
            ${list}
            ${emptyMarkup(tab.id)}
        </div>
    `;
    }).join("");

}

/**
 * ***************************************************************************
 * Приватное: пустое состояние конкретной вкладки с CTA-действием
 * (загрузка трека / создание плейлиста).
 * @param id - Идентификатор вкладки.
 * @returns HTML пустого состояния.
 * ***************************************************************************
 */
function emptyMarkup(id: string): string {

    if (id === "tracks") {
        return EmptyState.create({
            title: t("forms.music.empty_tracks.title"),
            description: t("forms.music.empty_tracks.desc"),
            icon: "music",
            compact: true,
            attributes: ["data-empty"],
            classes: ["hidden", "flex-1"],
            action: {
                text: t("forms.music.empty_tracks.action"),
                icon: "plus",
                attributes: ["action-upload-track"]
            }
        }).html;
    }

    return EmptyState.create({
        title: t("forms.music.empty_playlists.title"),
        description: t("forms.music.empty_playlists.desc"),
        icon: "list",
        compact: true,
        attributes: ["data-empty"],
        classes: ["hidden", "flex-1"],
        action: {
            text: t("forms.music.empty_playlists.action"),
            icon: "plus",
            attributes: ["action-create-playlist"]
        }
    }).html;

}
