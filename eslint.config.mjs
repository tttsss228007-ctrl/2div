import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "node_modules/**",
    ".cache/**",
    ".tmp/**",
    ".demo-data/**",
    "docs/review/**",
    "playwright-report/**",
    "test-results/**",
    "next-env.d.ts",
  ]),
  {
    rules: {
      // Обложки ивентов — локальные SVG-ассеты из public/demo/covers.
      "@next/next/no-img-element": "off",
      // Правила React Compiler из eslint-config-next 16: в интерактивном демо есть намеренные
      // паттерны (portal после mount, синхронизация состояния с URL и demo-store, ref для
      // актуального onClose в стеке диалогов). Оставляем их предупреждениями, а не блокерами.
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/refs": "warn",
    },
  },
]);
