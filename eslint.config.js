// Конфигурация ESLint для web-client (flat config).
// Проект полностью на TypeScript: исходники — только .ts, поэтому
// запрещаем any и default-экспорты (default допустим лишь в конфигах
// и entry-точках — см. исключения ниже).
import tseslint from "@typescript-eslint/eslint-plugin";
import tsparser from "@typescript-eslint/parser";
import importPlugin from "eslint-plugin-import-x";
import jsdocPlugin from "eslint-plugin-jsdoc";

export default [
    {
        // Файлы TypeScript: правила проекта (any и default-экспорты запрещены)
        files: ["**/*.ts"],
        languageOptions: {
            parser: tsparser,
            parserOptions: {
                ecmaVersion: "latest",
                sourceType: "module"
            }
        },
        plugins: {
            "@typescript-eslint": tseslint,
            "import": importPlugin,
            "jsdoc": jsdocPlugin
        },
        rules: {
            // Запрет any во всех видах
            "@typescript-eslint/no-explicit-any": "error",
            // Named exports по умолчанию
            "import/no-default-export": "error",
            // JSDoc обязателен для функций/классов/методов
            "jsdoc/require-jsdoc": ["error", {
                publicOnly: false,
                require: {
                    FunctionDeclaration: true,
                    MethodDefinition: true,
                    ClassDeclaration: true,
                    ArrowFunctionExpression: false,
                    FunctionExpression: false
                },
                contexts: ["TSInterfaceDeclaration", "TSTypeAliasDeclaration"]
            }],
            // Разделители-звёздочки в JSDoc (стиль проекта)
            "jsdoc/require-description": "error",
            // Запрет пустых @param/@returns
            "jsdoc/require-param-description": "error",
            "jsdoc/require-returns-description": "error"
        }
    },
    {
        // Исключения: конфиги и entry-точки (bun.build, eslint.config)
        // используют default-экспорт по канону — правило для них выключено
        files: [
            "bun.build.js",
            "bun.build.ts",
            "eslint.config.js",
            "**/*.config.ts",
            "**/*.config.js"
        ],
        rules: {
            "import/no-default-export": "off"
        }
    },
    {
        // Тесты: JSDoc на вспомогательных функциях и фейках не требуется
        // (имена самодокументируемы); правила описаний для существующих
        // JSDoc-блоков остаются
        files: ["tests/**", "**/*.test.ts"],
        rules: {
            "jsdoc/require-jsdoc": "off"
        }
    },
    {
        ignores: ["dist/**", "node_modules/**", "docs/**"]
    }
];
