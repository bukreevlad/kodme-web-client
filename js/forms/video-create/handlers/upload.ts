// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { getErrorMessage } from "../../../utils/helpers/error_util.js";
import { parseError } from "../../../utils/network/parse_error.js";
import { resolveMimeType, validateFile } from "../../../utils/validation/file_validator.js";
import { getKindByExtension } from "../../../config/file_types.js";
import { buildLocalMediaMetadata } from "../../../utils/media/local_media_metadata.js";
import { uploadDerivedAssets, matchBlobsToTargets } from "../../../utils/media/upload_derived_assets.js";
import { FormsRegistry } from "../../../core/managers/forms_registry.js";

// Импортируем components
import { ProgressIndicator } from "../../../components/progress.js";
import { Toast } from "../../../components/toast.js";

// Импортируем requests
import { getUploadUrlRequest } from "../requests/get_upload_url.js";
import { saveVideoRequest } from "../requests/save.js";

// Импортируем functions
import { updateEmptyState } from "../../video/functions/update_empty_state.js";
import { onTabSwitchHandler } from "../../video/handlers/on_tab_switch.js";

// Импортируем типы
import type { VideoCreate } from "../index.js";
import type { BroadcastStoreAddOptions, VideoItem } from "../../video/types.js";
import type { Video } from "../../video/index.js";
import { t } from "../../../utils/i18n/index.js";

// Формы с идущей загрузкой: защита от повторного запуска по двойному тапу
const uploading = new WeakSet<VideoCreate>();

/**
 * ***************************************************************************
 * Загрузка видео: выбор файла → пре-подписанный URL → оригинал в S3
 * (с прогрессом) → завершение на сервере (документ + запись библиотеки).
 *
 * Форма закрывается сразу после старта: видео появляется в списке вкладки
 * «Видео» временной карточкой с лоадером поверх обложки (кадр превью —
 * из локальной обработки файла, как в вложениях сообщений) и заменяется
 * реальной записью по завершении.
 *
 * Превью, длительность и рендеринги качества создаёт сервер после save.
 * @param form - Экземпляр формы.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function uploadHandler(form: VideoCreate): Promise<void> {

    // Без шаблона сохранять нечего
    const tpl = form.tpl;
    if (!tpl) return;

    // Устанавливаем элементы
    const title = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="title"]`);
    const about = tpl.querySelector<HTMLTextAreaElement>(`:scope >.content [name="about"]`);
    const isPublic = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="is-public"]`);

    // Поля обязаны входить в шаблон — иначе сохранять и подсвечивать нечего
    if (!title || !about || !isPublic) return;

    // Загрузка уже идёт — повторный запуск не строим (дубликаты видео)
    if (uploading.has(form)) return;
    uploading.add(form);

    // Флаг, что тост уже показан
    let isToastShown = false;

    // Форма раздела «Видео»: в её список уходит временная карточка
    const videoForm = FormsRegistry.getOwner<Video>("video");

    // Временная карточка идущей загрузки и её лоадеры
    const tempId = crypto.randomUUID();
    let tempAdded = false;
    const indicators: ProgressIndicator[] = [];

    /**
     * **************************************************************************
     * Убрать временную карточку и её лоадеры (загрузка не состоялась либо
     * карточка заменяется реальной записью).
     * **************************************************************************
     */
    function dropTempCard(): void {

        indicators.forEach((indicator) => indicator.destroy());
        indicators.length = 0;

        if (tempAdded && videoForm) {
            videoForm.videoStore.remove(tempId);
            updateEmptyState(videoForm, "videos");
            tempAdded = false;
        }

    }

    try {

        // Файл обязателен
        if (!form.file) {
            Toast.error(t("forms.video_create.toasts.file_required"));
            return;
        }

        // Файл живёт в инпуте формы, а форма закрывается до конца загрузки —
        // работаем с захваченной ссылкой (инпут удаляется вместе с шаблоном)
        const file = form.file;

        // Клиентская проверка файла до загрузки: расширение в white-листе,
        // размер, согласованность mime с расширением
        const validation = validateFile(file);
        if (!validation.isValid) {
            if (validation.code === "file_too_large") Toast.error(t("api.errors.file_too_large"));
            else if (validation.code === "invalid_mime") Toast.error(t("api.errors.invalid_mime"));
            else Toast.error(t("api.errors.invalid_extension"));
            return;
        }

        // Файл обязан быть видео: kind определяется расширением
        if (getKindByExtension(file) !== "video") {
            Toast.error(t("forms.video_create.toasts.file_required"));
            return;
        }

        // Название обязательно
        if (!title.value) {
            title.classList.add("invalid");
            Toast.error(t("forms.video_create.toasts.name_required"));
            return;
        }

        // Локальная метадата файла: кадр превью и длительность
        // обрабатываются клиентом — как в вложениях сообщений
        const localMeta = await buildLocalMediaMetadata(file);

        // Временная карточка сразу в список: файл виден в разделе до конца
        // загрузки, лоадер — поверх его обложки
        if (videoForm) {

            videoForm.tabs?.activateTab("videos");
            void onTabSwitchHandler(videoForm, "videos");

            if (videoForm.videosState.isFirstLoaded) {

                const tempVideo: VideoItem = {
                    id: tempId,
                    title: title.value,
                    about: about.value || null,
                    is_public: isPublic.checked,
                    source: "upload",
                    is_pending: true,
                    file: {
                        id: tempId,
                        mime_type: resolveMimeType(file),
                        size: file.size,
                        metadata: {
                            thumbnails: (localMeta.thumbnails ?? []).map((thumb) => ({ ...thumb })),
                            original: { duration: localMeta.original?.duration ?? null }
                        }
                    }
                };

                // Опции добавления: направление уходит в стор и дальше — в карточку
                const addOptions: BroadcastStoreAddOptions = { direction: "next" };
                videoForm.videoStore.add(tempVideo, addOptions);
                updateEmptyState(videoForm, "videos");
                tempAdded = true;

                // Лоадеры поверх обложки каждой DOM-копии карточки
                for (const element of videoForm.videoStore.getDomElements(tempId)) {
                    const wrap = element.querySelector<HTMLElement>(":scope [data-progress-wrap]");
                    if (!wrap) continue;
                    const indicator = new ProgressIndicator({ width: "48px" });
                    wrap.appendChild(indicator.getElement());
                    indicator.setProcessing();
                    indicators.push(indicator);
                }

            }

        }

        // Форма больше не нужна: ход загрузки виден в списке раздела
        form.modal?.close();

        // Пре-подписанный URL для загрузки оригинала в S3
        const uploadUrl = await getUploadUrlRequest({
            file_name: file.name,
            // MIME и размер обязательны: сервер сверяет MIME с расширением,
            // а размер подписывается в POST policy
            mime_type: resolveMimeType(file),
            size: file.size
        });

        // Грузим только оригинал: превью, длительность и рендеринги
        // создаёт сервер после save
        await uploadDerivedAssets({
            request: uploadUrl.data,
            blobs: matchBlobsToTargets(uploadUrl.data.targets, [
                { kind: "original", blob: file, mime_type: resolveMimeType(file) }
            ]),
            onProgress: ({ percent }) => {
                indicators.forEach((indicator) => indicator.update(percent));
            }
        });

        // Загрузка в S3 завершена — сервер обрабатывает файл
        indicators.forEach((indicator) => indicator.setProcessing());

        // Завершение загрузки: документ + запись библиотеки
        const response = await saveVideoRequest({
            document_id: uploadUrl.data.document_id,
            title: title.value,
            about: about.value,
            is_public: isPublic.checked
        });

        // Ответ без записи — сервер отклонил: показываем ошибку
        if (!response.status || !response.data) {
            dropTempCard();
            Toast.error(t("forms.video_create.toasts.upload_error"));
            return;
        }

        // Лоадеры пропадают, временная карточка заменяется реальной записью
        dropTempCard();
        if (videoForm) {

            if (videoForm.videosState.isFirstLoaded) {

                // Опции добавления: направление уходит в стор и дальше — в карточку
                const addOptions: BroadcastStoreAddOptions = { direction: "next" };
                videoForm.videoStore.add(response.data, addOptions);
                updateEmptyState(videoForm, "videos");

            }

        }

        // Toast
        Toast.success(t("forms.video_create.toasts.success_create"));

    } catch (error) {
        Logger.error(error);

        // Загрузка не состоялась — временная карточка с лоадерами убирается
        dropTempCard();

        // Разбор ошибки: имя вида TITLE_REQUIRED лежит в message формата «ИМЯ :: код»
        const message = getErrorMessage(error);
        const info = parseError(error);

        // Название обязательно
        if (message.includes("TITLE_REQUIRED")) {
            title.classList.add("invalid");
            Toast.error(t("forms.video_create.toasts.name_required"));
            isToastShown = true;
        }

        // Название не подходит по формату
        if (message.includes("INVALID_TITLE")) {
            title.classList.add("invalid");
            Toast.error(t("forms.video_create.toasts.name_invalid"));
            isToastShown = true;
        }

        // Описание не подходит по формату
        if (message.includes("INVALID_ABOUT")) {
            about.classList.add("invalid");
            Toast.error(t("forms.video_create.toasts.about_invalid"));
            isToastShown = true;
        }

        // Хранилище отклонило запрос (400 от S3, например пустое тело от Safari)
        if (info.code === "UPLOAD_REJECTED") {
            Toast.error(t("api.errors.upload_rejected"));
            isToastShown = true;
        }

        // Прочая ошибка сервера
        if (!isToastShown) {
            Toast.error(t("forms.video_create.toasts.upload_error"));
        }

    } finally {

        // Снимаем защиту от повторного запуска
        uploading.delete(form);

    }

}
