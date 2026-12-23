import js from "@eslint/js";
import ts from "typescript-eslint";
import hooks from "eslint-plugin-react-hooks";
import globals from "globals";

const typed = ["apps/{api,web}/src/**/*.{ts,tsx}", "apps/api/{security-tests,tests}/**/*.{ts,tsx}",
  "packages/shared/{src,tests}/**/*.{ts,tsx}", "apps/{api,web}/*.config.ts"];

export default [
  { ignores: ["**/dist/**", "**/coverage/**", "**/test-runs/**", "**/node_modules/**",
    "apps/api/dbc07b-checkpoint-evidence/**", "apps/api/prisma/**", "**/uploads/**"] },
  { ...js.configs.recommended, files: ["scripts/*.{cjs,mjs}", "apps/api/scripts/**/*.{cjs,mjs}"],
    languageOptions: { globals: globals.node } },
  ...[js.configs.recommended, ...ts.configs.recommended].map(config => ({ ...config, files: typed })),
  // Leaving fields out with a rest copy (`const { a: _a, ...rest } = x`) is deliberate, not an unused variable.
  { files: typed, rules: { "@typescript-eslint/no-unused-vars": ["error", { ignoreRestSiblings: true }] } },
  { files: ["apps/web/src/**/*.{ts,tsx}"], plugins: { "react-hooks": hooks },
    rules: hooks.configs.recommended.rules },
];
