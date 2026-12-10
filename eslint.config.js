import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores([
    '.next/**',
    'dist/**',
    'node_modules/**',
    'playwright-report/**',
    'test-results/**',
    'src/app/dashboard/page_backup.jsx',
  ]),
  {
    files: ['**/*.{js,jsx,mjs}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
    ],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
      },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      'no-unused-vars': [
        'error',
        {
          varsIgnorePattern: '^[A-Z_]|^set[A-Z]',
          argsIgnorePattern: '^_|^options$',
        },
      ],
      'no-useless-assignment': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
])
