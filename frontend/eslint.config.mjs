import js from "@eslint/js";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import globals from "globals";
import tseslint from "typescript-eslint";

const eslintConfig = [
  {
    ignores: [".next/**", "node_modules/**", "out/**", "build/**", "dist/**", "coverage/**"],
  },
  ...nextCoreWebVitals,
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
  {
    files: ["**/*.tsx"],
    languageOptions: {
      globals: {
        React: "readonly",
      },
    },
  },
  {
    files: ["*.config.js", "*.config.cjs", "postcss.config.js"],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },
];

export default eslintConfig;
