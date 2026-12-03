// Импортируем типы
import type { ChannelModerationLog } from "../index.js";

/**
 * ***************************************************************************
 * Переключение нижнего лоадера списка журнала: виден, пока догружается
 * очередная страница записей. Пара hidden/flex переключается из JS.
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function updateLoader(form: ChannelModerationLog): void {

    const isLoading = form.isLoadingNext === true;
    form.loader?.classList.toggle("hidden", !isLoading);
    form.loader?.classList.toggle("flex", isLoading);

}
