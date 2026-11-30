/* oxlint-disable unicorn/no-empty-file -- commented out for rollback (NestJS 12 migration) */
// @nest12-rollback: ESLint is replaced by oxlint (see .oxlintrc.json). Uncomment this file and
// restore the eslint packages from "removedDevDependencies" in package.json to roll back.
// // @ts-check
// import eslint from '@eslint/js';
// import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended';
// import globals from 'globals';
// import tseslint from 'typescript-eslint';
//
// export default tseslint.config(
//   {
//     ignores: ["**/*spec.ts", "test/**/*", "src/paginate-overwrite/services/overwrite-paginate.service.ts"],
//   },
//   eslint.configs.recommended,
//   ...tseslint.configs.recommendedTypeChecked,
//   eslintPluginPrettierRecommended,
//   {
//     languageOptions: {
//       globals: {
//         ...globals.node,
//         ...globals.jest,
//       },
//       sourceType: 'commonjs',
//       parserOptions: {
//         projectService: true,
//         tsconfigRootDir: import.meta.dirname,
//       },
//     },
//   },
//   {
//     rules: {
//       '@typescript-eslint/no-explicit-any': 'off',
//       '@typescript-eslint/no-floating-promises': 'warn',
//       '@typescript-eslint/no-unsafe-argument': 'warn',
//       '@typescript-eslint/require-await': 'off',
//       "prettier/prettier": ["error", { endOfLine: "auto" }],
//       '@typescript-eslint/no-require-imports': 'off'
//     },
//   },
// );
