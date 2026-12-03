// Импортируем типы
import type { ChannelModeratorsManager } from "../index.js";

/**
 * ***************************************************************************
 * Переключение лоадеров списка модераторов: виден, пока догружается очередная
 * страница записей (prev — у верхней границы, next — у нижней). Пара
 * hidden/flex переключается из JS.
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function updateLoader(form: ChannelModeratorsManager): void {

    const isLoadingPrev = form.isLoadingPrev === true;
    form.loaderTop?.classList.toggle("hidden", !isLoadingPrev);
    form.loaderTop?.classList.toggle("flex", isLoadingPrev);

    const isLoadingNext = form.isLoadingNext === true;
    form.loaderBottom?.classList.toggle("hidden", !isLoadingNext);
    form.loaderBottom?.classList.toggle("flex", isLoadingNext);

}
