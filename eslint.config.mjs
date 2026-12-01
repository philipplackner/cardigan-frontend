import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import { importX } from 'eslint-plugin-import-x'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import { architecturePlugin } from './scripts/eslint/architecturePlugin.mjs'

const NETWORK_AND_STORAGE_GLOBALS = [
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'localStorage',
  'sessionStorage',
  'indexedDB',
]

const PRESENTATION_IO_MESSAGE =
  'Presentation code (components/, hooks/) must not reach the network or storage. Go through the feature api/ folder.'

export default defineConfig([
  globalIgnores([
    'src/core/api/generated/**',
    'src/app/routeTree.gen.ts',
    'dist/**',
    'coverage/**',
    'reports/**',
    '.stryker-tmp/**',
    '.claude/**',
  ]),
  {
    files: ['**/*.{ts,tsx,js,mjs}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
    ],
    plugins: {
      'import-x': importX,
      architecture: architecturePlugin,
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
        },
      ],
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      '@typescript-eslint/no-explicit-any': 'error',
      'import-x/no-default-export': 'error',
    },
  },
  {
    files: ['src/**'],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    files: ['*.{ts,mjs,js}', 'scripts/**'],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ['**/*.tsx'],
    plugins: {
      'react-refresh': reactRefresh,
    },
    rules: {
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
    },
  },
  {
    files: ['**/*.config.{ts,mjs}'],
    rules: {
      'import-x/no-default-export': 'off',
    },
  },
  {
    files: ['src/**'],
    ignores: ['**/testing/**'],
    rules: {
      'architecture/data-access-returns-promise': 'error',
    },
  },
  {
    files: ['src/**/*.tsx'],
    rules: {
      'architecture/screen-props-only': 'error',
    },
  },
  {
    files: ['**/*.test.ts', '**/*.test.tsx'],
    rules: {
      'architecture/test-location': 'error',
    },
  },
  {
    files: ['src/core/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/app', '@/app/**', '@/features', '@/features/**'],
              message: 'core must not import from app or features.',
            },
            {
              regex: '^(\\.\\./)+(app|features)(/|$)',
              message: 'core must not import from app or features.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/features/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/app', '@/app/**', '@/features', '@/features/**'],
              message:
                'Features must not import from app or other features. Use relative imports inside a feature.',
            },
            {
              regex: '^(\\.\\./)+app(/|$)',
              message: 'Features must not import from app.',
            },
            {
              group: ['@radix-ui/*', 'radix-ui', 'radix-ui/*'],
              message: 'Use the components from @/core/ui instead.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/features/**/types.ts', 'src/features/**/utils/**'],
    ignores: ['**/*.test.ts', '**/*.test.tsx'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'react',
                'react/**',
                'react-dom',
                'react-dom/**',
                '@tanstack/*',
                'i18next',
                'i18next/**',
                'react-i18next',
                'react-i18next/**',
                'radix-ui',
                'radix-ui/*',
                '@radix-ui/*',
                'react-hook-form',
                'react-hook-form/**',
                '@/core/ui',
                '@/core/ui/**',
                '@/core/auth',
                '@/core/auth/**',
                '@/core/api',
                '@/core/api/**',
              ],
              allowTypeImports: true,
              message:
                'The feature domain (types.ts, utils/) must not depend on frameworks. Use `import type` for types.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/features/**/components/**', 'src/features/**/hooks/**'],
    ignores: ['**/*.test.ts', '**/*.test.tsx'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/core/api', '@/core/api/**'],
              message: PRESENTATION_IO_MESSAGE,
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/features/**/components/**', 'src/features/**/hooks/**'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...NETWORK_AND_STORAGE_GLOBALS.map((name) => ({
          name,
          message: PRESENTATION_IO_MESSAGE,
        })),
      ],
      'no-restricted-properties': [
        'error',
        ...['window', 'globalThis'].flatMap((object) =>
          NETWORK_AND_STORAGE_GLOBALS.map((property) => ({
            object,
            property,
            message: PRESENTATION_IO_MESSAGE,
          })),
        ),
      ],
    },
  },
])
