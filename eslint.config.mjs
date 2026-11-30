// Configuration ESLint : les règles recommandées pour JavaScript et TypeScript, sans réglage exotique.
// Lancer : npm run lint
import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["node_modules/", "dist/", "docs/", "web/"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
);
