import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import { importX } from 'eslint-plugin-import-x'
import jsdoc from 'eslint-plugin-jsdoc'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import sonarjs from 'eslint-plugin-sonarjs'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import { architecturePlugin } from './scripts/eslint/architecturePlugin.mjs'
import { commentsPlugin } from './scripts/eslint/commentsPlugin.mjs'

const PRESENTATION_IO_MESSAGE =
  'Presentation code (components/, hooks/) must not reach the network or storage. Go through the feature api/ folder.'

const CORE_BOUNDARY_PATTERNS = [
  {
    group: ['@/app', '@/app/**', '@/features', '@/features/**'],
    message: 'core must not import from app or features.',
  },
  {
    regex: '^(\\.\\./)+(app|features)(/|$)',
    message: 'core must not import from app or features.',
  },
]

const FEATURE_BOUNDARY_PATTERNS = [
  {
    group: ['@/app', '@/app/**', '@/features', '@/features/**'],
    message:
      'Features must not import from app or other features. Use relative imports inside a feature.',
  },
  {
    regex: '^(\\.\\./)+app(/|$)',
    message: 'Features must not import from app.',
  },
]

const RADIX_PATTERN = {
  group: ['@radix-ui/*', 'radix-ui', 'radix-ui/*'],
  message: 'Use the components from @/core/ui instead.',
}

const FRAMEWORK_FREE_DOMAIN_PATTERN = {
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
}

const PRESENTATION_API_PATTERN = {
  group: ['@/core/api', '@/core/api/**'],
  message: PRESENTATION_IO_MESSAGE,
}

const NETWORK_AND_STORAGE_GLOBALS = [
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'localStorage',
  'sessionStorage',
  'indexedDB',
]

const NETWORK_AND_STORAGE_RESTRICTED_GLOBALS = NETWORK_AND_STORAGE_GLOBALS.map(
  (name) => ({ name, message: PRESENTATION_IO_MESSAGE }),
)

const NETWORK_AND_STORAGE_RESTRICTED_PROPERTIES = [
  'window',
  'globalThis',
].flatMap((object) =>
  NETWORK_AND_STORAGE_GLOBALS.map((property) => ({
    object,
    property,
    message: PRESENTATION_IO_MESSAGE,
  })),
)

const PRODUCTION_IGNORES = [
  '**/*.test.ts',
  '**/*.test.tsx',
  '**/testing/**',
  'src/preview/**',
]

const CLASS_NAME_PATHS = ['clsx', 'tailwind-merge'].map((name) => ({
  name,
  message: 'Build class names with cn from @/core/ui.',
}))

const RUNTIME_I18NEXT_PATTERN = {
  group: ['i18next', 'i18next/**'],
  allowTypeImports: true,
  message:
    'Use useTranslation or a passed TFunction instead of the i18next instance. `import type` is allowed.',
}

const MATCH_MEDIA_MESSAGE = 'Use useIsPhoneLayout from @/core/ui.'

const MATCH_MEDIA_RESTRICTED_GLOBALS = [
  { name: 'matchMedia', message: MATCH_MEDIA_MESSAGE },
]

const MATCH_MEDIA_RESTRICTED_PROPERTIES = ['window', 'globalThis'].map(
  (object) => ({
    object,
    property: 'matchMedia',
    message: MATCH_MEDIA_MESSAGE,
  }),
)

const INLINE_SVG_SYNTAX = {
  selector: "JSXOpeningElement[name.name='svg']",
  message: 'Use Icon or IconButton with an icon from @/core/ui.',
}

const CLOCK_MESSAGE =
  'Read the current time through the clock from @/core/utils (useNow or ClockContext).'

const CURRENT_TIME_SYNTAX = [
  {
    selector: "NewExpression[callee.name='Date'][arguments.length=0]",
    message: CLOCK_MESSAGE,
  },
  {
    selector:
      "CallExpression[callee.object.name='Date'][callee.property.name='now']",
    message: CLOCK_MESSAGE,
  },
]

const NEW_QUERY_CLIENT_SYNTAX = {
  selector: "NewExpression[callee.name='QueryClient']",
  message:
    'Use createQueryClient or createTestQueryClient from @/core/api/queryClient.',
}

const VI_MOCK_CALL =
  "CallExpression[callee.object.name='vi'][callee.property.name=/^(mock|doMock)$/]"
// esquery ends a regex at the first slash, so \x2F stands for '/'.
const PROJECT_MODULE = '/^(@\\x2F|\\.)/'
const VI_MOCK_MESSAGE =
  "Don't mock project modules. Use a fake from a testing/ folder or MSW."

const PROJECT_MODULE_MOCK_SYNTAX = [
  {
    selector: `${VI_MOCK_CALL}[arguments.0.value=${PROJECT_MODULE}]`,
    message: VI_MOCK_MESSAGE,
  },
  {
    selector: `${VI_MOCK_CALL}[arguments.0.source.value=${PROJECT_MODULE}]`,
    message: VI_MOCK_MESSAGE,
  },
]

function restrictedImports({ paths = [], patterns = [] }) {
  return ['error', { paths, patterns }]
}

const FIRE_EVENT_PATH = {
  name: '@testing-library/react',
  importNames: ['fireEvent'],
  message: 'Use user-event (@testing-library/user-event) instead of fireEvent.',
}

function srcImports({ paths = [], patterns = [] } = {}) {
  return restrictedImports({ paths: [FIRE_EVENT_PATH, ...paths], patterns })
}

// The project service only accepts single-level globs for missing fixture paths, so one per depth.
const LINT_FIXTURE_GLOBS = [1, 2, 3, 4, 5].map(
  (depth) => `src/${'*/'.repeat(depth - 1)}__lintFixtures__/*.{ts,tsx}`,
)

export default defineConfig([
  globalIgnores([
    'src/core/api/generated/**',
    'src/app/routeTree.gen.ts',
    'dist/**',
    'coverage/**',
    'reports/**',
    '.stryker-tmp/**',
    '.claude/**',
    'playwright-report/**',
    'test-results/**',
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
      comments: commentsPlugin,
      jsdoc,
      sonarjs,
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
      'architecture/disable-needs-reason': 'error',
      'comments/no-private-doc': 'error',
      'comments/long-comment': 'warn',
      'jsdoc/check-param-names': 'error',
      // Prettier wraps code at 80, so this only catches long comments.
      'max-len': [
        'error',
        {
          code: 120,
          ignoreStrings: true,
          ignoreTemplateLiterals: true,
          ignoreUrls: true,
          ignoreRegExpLiterals: true,
        },
      ],
      'max-depth': ['error', 3],
      'sonarjs/cognitive-complexity': ['error', 12],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: LINT_FIXTURE_GLOBS,
          defaultProject: 'tsconfig.test.json',
          // Only the boundary test's virtual fixtures use the default project; real files never do.
          maximumDefaultProjectFileMatchCount_THIS_WILL_SLOW_DOWN_LINTING: 1000,
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
    },
  },
  {
    files: ['src/**'],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      'no-console': 'error',
      'no-alert': 'error',
      'no-restricted-imports': srcImports(),
    },
  },
  {
    files: ['src/app/rootErrorHandlers.ts'],
    rules: {
      'no-console': 'off',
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
    ignores: ['**/testing/**'],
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
    files: ['src/**'],
    ignores: PRODUCTION_IGNORES,
    rules: {
      'architecture/no-hardcoded-text': 'error',
    },
  },
  {
    files: ['**/*.test.ts', '**/*.test.tsx'],
    rules: {
      'architecture/test-location': 'error',
    },
  },
  {
    files: ['src/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        NEW_QUERY_CLIENT_SYNTAX,
        ...PROJECT_MODULE_MOCK_SYNTAX,
      ],
    },
  },
  {
    files: ['src/**'],
    ignores: PRODUCTION_IGNORES,
    rules: {
      'no-restricted-imports': srcImports({ paths: CLASS_NAME_PATHS }),
    },
  },
  {
    files: ['src/core/**'],
    rules: {
      'no-restricted-imports': srcImports({
        patterns: CORE_BOUNDARY_PATTERNS,
      }),
    },
  },
  {
    files: ['src/core/**'],
    ignores: PRODUCTION_IGNORES,
    rules: {
      'no-restricted-imports': srcImports({
        paths: CLASS_NAME_PATHS,
        patterns: CORE_BOUNDARY_PATTERNS,
      }),
    },
  },
  {
    files: ['src/core/ui/cn.ts'],
    rules: {
      'no-restricted-imports': srcImports({
        patterns: CORE_BOUNDARY_PATTERNS,
      }),
    },
  },
  {
    files: ['src/features/**'],
    rules: {
      'no-restricted-imports': srcImports({
        patterns: [...FEATURE_BOUNDARY_PATTERNS, RADIX_PATTERN],
      }),
    },
  },
  {
    files: ['src/features/**'],
    ignores: PRODUCTION_IGNORES,
    rules: {
      'no-restricted-imports': srcImports({
        paths: CLASS_NAME_PATHS,
        patterns: [...FEATURE_BOUNDARY_PATTERNS, RADIX_PATTERN],
      }),
      '@typescript-eslint/no-restricted-imports': restrictedImports({
        patterns: [RUNTIME_I18NEXT_PATTERN],
      }),
    },
  },
  {
    files: ['src/features/**', 'src/app/**'],
    ignores: PRODUCTION_IGNORES,
    rules: {
      'no-restricted-globals': ['error', ...MATCH_MEDIA_RESTRICTED_GLOBALS],
      'no-restricted-properties': [
        'error',
        ...MATCH_MEDIA_RESTRICTED_PROPERTIES,
      ],
      'no-restricted-syntax': [
        'error',
        NEW_QUERY_CLIENT_SYNTAX,
        ...PROJECT_MODULE_MOCK_SYNTAX,
        INLINE_SVG_SYNTAX,
        ...CURRENT_TIME_SYNTAX,
      ],
    },
  },
  {
    files: ['src/features/**/types.ts', 'src/features/**/utils/**'],
    ignores: ['**/*.test.ts', '**/*.test.tsx'],
    rules: {
      '@typescript-eslint/no-restricted-imports': restrictedImports({
        patterns: [FRAMEWORK_FREE_DOMAIN_PATTERN],
      }),
    },
  },
  {
    files: ['src/features/**/components/**', 'src/features/**/hooks/**'],
    ignores: ['**/*.test.ts', '**/*.test.tsx'],
    rules: {
      '@typescript-eslint/no-restricted-imports': restrictedImports({
        patterns: [PRESENTATION_API_PATTERN],
      }),
    },
  },
  {
    files: ['src/features/**/components/**', 'src/features/**/hooks/**'],
    ignores: PRODUCTION_IGNORES,
    rules: {
      '@typescript-eslint/no-restricted-imports': restrictedImports({
        patterns: [PRESENTATION_API_PATTERN, RUNTIME_I18NEXT_PATTERN],
      }),
    },
  },
  {
    files: ['src/features/**/components/**', 'src/features/**/hooks/**'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...NETWORK_AND_STORAGE_RESTRICTED_GLOBALS,
      ],
      'no-restricted-properties': [
        'error',
        ...NETWORK_AND_STORAGE_RESTRICTED_PROPERTIES,
      ],
    },
  },
  {
    files: ['src/features/**/components/**', 'src/features/**/hooks/**'],
    ignores: PRODUCTION_IGNORES,
    rules: {
      'no-restricted-globals': [
        'error',
        ...NETWORK_AND_STORAGE_RESTRICTED_GLOBALS,
        ...MATCH_MEDIA_RESTRICTED_GLOBALS,
      ],
      'no-restricted-properties': [
        'error',
        ...NETWORK_AND_STORAGE_RESTRICTED_PROPERTIES,
        ...MATCH_MEDIA_RESTRICTED_PROPERTIES,
      ],
    },
  },
  {
    files: ['src/core/api/queryClient.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...PROJECT_MODULE_MOCK_SYNTAX],
    },
  },
])
