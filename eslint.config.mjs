// Configuration ESLint : les règles recommandées pour JavaScript et TypeScript, sans réglage exotique.
// Lancer : npm run lint
import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["node_modules/", "dist/", "docs/", "web/"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  // Les scripts .mjs tournent sous Node : on déclare ses variables globales (les .ts les ont via @types/node).
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: { globals: { console: "readonly", process: "readonly" } },
  },
);
