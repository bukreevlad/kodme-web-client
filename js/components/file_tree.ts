// Импортируем utils
import { Icons } from "../utils/icons.js";
import { Logger } from "../utils/logs/logger.js";
import { formatBytes } from "../utils/string/format_bytes.js";

/** Тип узла дерева файлов. */
export type FileTreeKind = "folder" | "video" | "audio" | "subtitle" | "other";

/** Тип файла, по которому дерево сообщает о выборе. */
export type FileTreeSelectableKind = "video" | "audio" | "subtitle";

/**
 * Файл для дерева: минимальный набор полей, общий для разных источников
 * (торрент, облако и т.п.).
 */
export interface FileTreeFile {
    /** Id файла. */
    id: string;
    /** Индекс файла у источника (необязателен). */
    file_index?: number | undefined;
    /** Путь файла (сегменты через `/` или `\`). */
    path: string;
    /** Размер файла, байт. */
    size: number;
    /** Явный признак видеофайла (если источник его знает). */
    is_video?: boolean | undefined;
}

/**
 * Активные файлы дерева для подсветки строк.
 */
export interface FileTreeActiveState {
    /** Id активного видеофайла. */
    videoId?: string | null | undefined;
    /** Индекс активного внешнего аудиофайла. */
    audioFileIndex?: number | null | undefined;
    /** Индекс активного файла субтитров. */
    subtitleFileIndex?: number | null | undefined;
}

/**
 * Настройки дерева файлов.
 */
export interface FileTreeOptions {
    /** Файлы источника. */
    files: FileTreeFile[];
    /** Выбор файла (видео, аудио или субтитры). */
    onSelect?: ((file: FileTreeFile, kind: FileTreeSelectableKind) => void | Promise<void>) | undefined;
    /** Начальная подсветка активных строк. */
    active?: FileTreeActiveState | undefined;
    /** Изначально раскрытые папки (пути). */
    expandedFolders?: Iterable<string> | undefined;
    /** Доступное имя дерева для скринридера. */
    ariaLabel?: string | undefined;
    /** Дополнительные CSS-классы корня. */
    classes?: string[] | undefined;
}

/** Узел-папка дерева файлов. */
interface TreeFolderNode {
    kind: "folder";
    name: string;
    path: string;
    size: number;
    children: TreeNode[];
}

/** Узел-файл дерева файлов. */
interface TreeFileNode {
    kind: "file";
    name: string;
    path: string;
    size: number;
    file: FileTreeFile;
}

/** Узел дерева файлов. */
type TreeNode = TreeFolderNode | TreeFileNode;

/** Расширения аудиофайлов. */
const AUDIO_EXTENSIONS = new Set([
    ".mka", ".flac", ".aac", ".ac3", ".eac3", ".dts", ".mp3", ".ogg", ".opus", ".wav", ".m4a"
]);

/** Расширения текстовых субтитров. */
const SUBTITLE_EXTENSIONS = new Set([".srt", ".ass", ".ssa", ".vtt"]);

/** Класс подсветки активной строки. */
const ACTIVE_ROW_CLASS = "bg-[var(--second-bg)]";

/**
 * ***************************************************************************
 * FILE_TREE - переиспользуемое дерево файлов: папки сворачиваются, файлы
 * показываются с иконкой и размером, активные строки подсвечиваются.
 * Компонент не зависит от источника файлов: выбор и состав данных задаёт
 * вызывающая сторона через настройки.
 * ***************************************************************************
 */
export class FileTree {

    /** Настройки дерева. */
    options: FileTreeOptions;

    /** Корневой элемент дерева. */
    private _element: HTMLDivElement;

    /** Файлы источника. */
    private _files: FileTreeFile[];

    /** Текущая подсветка активных строк. */
    private _active: FileTreeActiveState;

    /** Раскрытые папки (пути). */
    private _expandedFolders: Set<string>;

    /**
     * ***************************************************************************
     * Конструктор: сохраняет настройки и строит дерево.
     * @param options - Настройки дерева (см. FileTreeOptions).
     * ***************************************************************************
     */
    constructor(options: FileTreeOptions) {

        this.options = options;
        this._files = options.files;
        this._active = options.active ?? {};
        this._expandedFolders = new Set(options.expandedFolders ?? []);

        this._element = document.createElement("div");
        this._element.className = ["flex flex-col gap-1", ...(options.classes ?? [])].filter(Boolean).join(" ");
        this._element.setAttribute("role", "tree");
        if (options.ariaLabel) this._element.setAttribute("aria-label", options.ariaLabel);

        this._render();

    }

    /**
     * ***************************************************************************
     * Корневой DOM-элемент дерева для вставки в контейнер.
     * ***************************************************************************
     */
    get element(): HTMLElement {
        return this._element;
    }

    /**
     * ***************************************************************************
     * Заменить список файлов и перестроить дерево.
     * @param files - Новые файлы.
     * ***************************************************************************
     */
    setFiles(files: FileTreeFile[]): void {
        this._files = files;
        this._render();
    }

    /**
     * ***************************************************************************
     * Обновить подсветку активных строк без перестроения дерева.
     * @param active - Активные файлы (см. FileTreeActiveState).
     * ***************************************************************************
     */
    setActive(active: FileTreeActiveState): void {
        this._active = active;
        this._applyActive();
    }

    /**
     * ***************************************************************************
     * Раскрыть все папки-предки файла, чтобы он был виден в дереве.
     * @param filePath - Путь файла.
     * ***************************************************************************
     */
    expandForFile(filePath: string | undefined): void {

        if (!filePath) return;
        const parts = normalizePath(filePath).split("/").filter(Boolean);
        parts.pop();

        let path = "";
        let changed = false;
        for (const part of parts) {
            path = path ? `${path}/${part}` : part;
            if (!this._expandedFolders.has(path)) {
                this._expandedFolders.add(path);
                changed = true;
            }
        }

        if (changed) this._render();

    }

    /**
     * ***************************************************************************
     * Освободить DOM дерева.
     * ***************************************************************************
     */
    destroy(): void {
        this._element.replaceChildren();
        this._files = [];
    }

    /**
     * ***************************************************************************
     * Приватное: построить и отрисовать дерево.
     * ***************************************************************************
     */
    private _render(): void {

        this._element.replaceChildren();
        const tree = buildTree(this._files);
        for (const node of tree) {
            this._element.appendChild(this._renderNode(node, 0));
        }
        this._applyActive();

    }

    /**
     * ***************************************************************************
     * Приватное: отрисовка узла дерева.
     * @param node - Узел.
     * @param depth - Глубина вложенности.
     * @returns DOM-элемент узла.
     * ***************************************************************************
     */
    private _renderNode(node: TreeNode, depth: number): HTMLElement {

        // Папка: клик сворачивает/разворачивает содержимое
        if (node.kind === "folder") {

            const wrapper = document.createElement("div");
            wrapper.className = "flex flex-col";

            const expanded = this._expandedFolders.has(node.path);
            const row = this._createRow(depth, true);
            row.title = node.path;
            row.setAttribute("aria-expanded", String(expanded));

            const chevron = createIcon(expanded ? "chevron-down" : "chevron-right", 16);
            const folderIcon = createIcon(expanded ? "folder-open" : "folder", 18);
            const name = createName(node.name);
            name.classList.add("font-medium");
            const size = createSize(node.size);

            row.append(chevron, folderIcon, name, size);

            const children = document.createElement("div");
            children.className = "flex flex-col";
            children.setAttribute("role", "group");
            children.classList.toggle("hidden", !expanded);
            for (const child of node.children) {
                children.appendChild(this._renderNode(child, depth + 1));
            }

            row.addEventListener("click", () => {
                const isExpanded = !this._expandedFolders.has(node.path);
                if (isExpanded) this._expandedFolders.add(node.path);
                else this._expandedFolders.delete(node.path);
                children.classList.toggle("hidden", !isExpanded);
                row.setAttribute("aria-expanded", String(isExpanded));
                setIcon(chevron, isExpanded ? "chevron-down" : "chevron-right", 16);
                setIcon(folderIcon, isExpanded ? "folder-open" : "folder", 18);
            });

            wrapper.append(row, children);
            return wrapper;

        }

        // Файл: тип определяет иконку и действие по клику
        const kind = fileKind(node.file);
        const interactive = kind !== "other" && Boolean(this.options.onSelect);
        const row = this._createRow(depth, interactive);
        row.dataset.treeFile = "1";
        row.dataset.treeKind = kind;
        row.dataset.fileId = node.file.id;
        row.dataset.fileIndex = node.file.file_index !== undefined ? String(node.file.file_index) : "";
        row.title = node.path;

        const spacer = document.createElement("span");
        spacer.className = "w-4 h-4 shrink-0";
        const iconName = kind === "video" ? "movie" : kind === "audio" ? "music" : kind === "subtitle" ? "subtitles" : "file";
        const icon = createIcon(iconName, 18);
        const name = createName(node.name);
        const size = createSize(node.size);

        row.append(spacer, icon, name, size);

        if (interactive) {
            const onSelect = this.options.onSelect;
            const selectableKind: FileTreeSelectableKind = kind;
            if (onSelect) {
                row.addEventListener("click", () => {
                    void Promise.resolve(onSelect(node.file, selectableKind)).catch(error => Logger.error(error));
                });
            }
        }

        return row;

    }

    /**
     * ***************************************************************************
     * Приватное: строка дерева.
     * @param depth - Глубина вложенности.
     * @param interactive - Кликабельная ли строка.
     * @returns Элемент строки.
     * ***************************************************************************
     */
    private _createRow(depth: number, interactive: boolean): HTMLElement {

        const row = document.createElement("div");
        row.setAttribute("role", "treeitem");
        row.className = `flex items-center gap-2 min-h-11 py-2 pr-2 rounded-lg min-w-0 select-none ${
            interactive
                ? "cursor-pointer hover:bg-[var(--second-bg)] active:bg-[var(--second-bg)]"
                : "cursor-default opacity-60"
        }`;
        row.style.paddingLeft = `${8 + depth * 16}px`;
        if (interactive) {
            row.tabIndex = 0;
            row.addEventListener("keydown", (event) => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    row.click();
                }
            });
        }
        return row;

    }

    /**
     * ***************************************************************************
     * Приватное: подсветка активных строк дерева.
     * ***************************************************************************
     */
    private _applyActive(): void {

        for (const row of this._element.querySelectorAll<HTMLElement>("[data-tree-file]")) {
            const kind = row.dataset.treeKind;
            let active = false;
            if (kind === "video") {
                active = this._active.videoId !== undefined && row.dataset.fileId === this._active.videoId;
            } else if (kind === "audio") {
                active = this._active.audioFileIndex != null && row.dataset.fileIndex === String(this._active.audioFileIndex);
            } else if (kind === "subtitle") {
                active = this._active.subtitleFileIndex != null && row.dataset.fileIndex === String(this._active.subtitleFileIndex);
            }
            row.classList.toggle(ACTIVE_ROW_CLASS, active);
        }

    }

}

/**
 * ***************************************************************************
 * Приватное: нормализовать разделители пути.
 * @param path - Путь файла.
 * @returns Путь с `/`.
 * ***************************************************************************
 */
function normalizePath(path: string): string {
    return path.replace(/\\/g, "/");
}

/**
 * ***************************************************************************
 * Приватное: тип файла по расширению/is_video.
 * @param file - Файл дерева.
 * @returns Тип файла.
 * ***************************************************************************
 */
function fileKind(file: FileTreeFile): Exclude<FileTreeKind, "folder"> {

    if (file.is_video) return "video";
    const name = normalizePath(file.path).toLowerCase();
    const dot = name.lastIndexOf(".");
    const ext = dot >= 0 ? name.slice(dot) : "";
    if (AUDIO_EXTENSIONS.has(ext)) return "audio";
    if (SUBTITLE_EXTENSIONS.has(ext)) return "subtitle";
    return "other";

}

/**
 * ***************************************************************************
 * Приватное: построить дерево узлов из плоского списка файлов.
 * @param files - Файлы источника.
 * @returns Корневые узлы дерева.
 * ***************************************************************************
 */
function buildTree(files: FileTreeFile[]): TreeNode[] {

    const root: TreeFolderNode = { kind: "folder", name: "", path: "", size: 0, children: [] };
    const folders = new Map<string, TreeFolderNode>([["", root]]);

    for (const file of files) {
        const segments = normalizePath(file.path).split("/").filter(Boolean);
        if (segments.length === 0) continue;
        const fileName = segments.pop();
        if (!fileName) continue;

        let parent = root;
        let folderPath = "";
        for (const segment of segments) {
            folderPath = folderPath ? `${folderPath}/${segment}` : segment;
            let folder = folders.get(folderPath);
            if (!folder) {
                folder = { kind: "folder", name: segment, path: folderPath, size: 0, children: [] };
                folders.set(folderPath, folder);
                parent.children.push(folder);
            }
            parent = folder;
        }

        parent.children.push({
            kind: "file",
            name: fileName,
            path: normalizePath(file.path),
            size: Number(file.size ?? 0),
            file
        });
    }

    computeFolderSizes(root);
    sortNodes(root.children);
    return root.children;

}

/**
 * ***************************************************************************
 * Приватное: посчитать суммарный размер папок.
 * @param node - Узел дерева.
 * @returns Размер узла, байт.
 * ***************************************************************************
 */
function computeFolderSizes(node: TreeNode): number {
    if (node.kind === "file") return node.size;
    let total = 0;
    for (const child of node.children) total += computeFolderSizes(child);
    node.size = total;
    return total;
}

/**
 * ***************************************************************************
 * Приватное: сортировка узлов: папки выше файлов, по имени с учётом чисел.
 * @param nodes - Узлы дерева.
 * ***************************************************************************
 */
function sortNodes(nodes: TreeNode[]): void {
    nodes.sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === "folder" ? -1 : 1;
        return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
    });
    for (const node of nodes) {
        if (node.kind === "folder") sortNodes(node.children);
    }
}

/**
 * ***************************************************************************
 * Приватное: обёртка с иконкой.
 * @param name - Имя иконки Tabler.
 * @param size - Размер, px.
 * @returns Элемент-обёртка.
 * ***************************************************************************
 */
function createIcon(name: string, size: number): HTMLElement {
    const holder = document.createElement("span");
    holder.className = "shrink-0 flex items-center justify-center text-muted";
    setIcon(holder, name, size);
    return holder;
}

/**
 * ***************************************************************************
 * Приватное: заменить иконку в обёртке.
 * @param holder - Элемент-обёртка.
 * @param name - Имя иконки Tabler.
 * @param size - Размер, px.
 * ***************************************************************************
 */
function setIcon(holder: HTMLElement, name: string, size: number): void {
    const icon = Icons.icon(name, { settings: { size } });
    holder.replaceChildren(...(icon ? [icon] : []));
}

/**
 * ***************************************************************************
 * Приватное: имя узла.
 * @param text - Имя файла или папки.
 * @returns Элемент имени.
 * ***************************************************************************
 */
function createName(text: string): HTMLElement {
    const name = document.createElement("span");
    name.className = "flex-1 min-w-0 truncate text-sm";
    name.textContent = text;
    return name;
}

/**
 * ***************************************************************************
 * Приватное: размер узла.
 * @param bytes - Размер, байт.
 * @returns Элемент размера.
 * ***************************************************************************
 */
function createSize(bytes: number): HTMLElement {
    const size = document.createElement("span");
    size.className = "text-xs text-muted shrink-0";
    size.textContent = formatBytes(bytes);
    return size;
}
