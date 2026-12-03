import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import { describe, expect, it } from 'vitest'
import { architecturePlugin } from './architecturePlugin.mjs'

RuleTester.describe = describe
RuleTester.it = it
RuleTester.itOnly = it.only

const ruleTester = new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
})

const { rules } = architecturePlugin

describe('architecturePlugin', () => {
  it('is named architecture', () => {
    expect(architecturePlugin.meta?.name).toBe('architecture')
  })
})

ruleTester.run(
  'data-access-returns-promise',
  rules['data-access-returns-promise'],
  {
    valid: [
      'type LabelsDataAccess = { listLabels(): Promise<Label[]>; deleteLabel: (id: string) => Promise<void> }',
      'type LabelsDataAccess = Base & { listLabels(): Promise<Label[]> }',
      'type LabelPickerState = { selected(): string[] }',
      'type LabelsDataAccess = { name: string; count: number }',
      'type LabelsDataAccess = Base',
    ],
    invalid: [
      {
        code: 'type LabelsDataAccess = { listLabels(): Label[] }',
        errors: [{ messageId: 'notPromise', line: 1, column: 27 }],
      },
      {
        code: 'type LabelsDataAccess = { deleteLabel: (id: string) => void }',
        errors: [{ messageId: 'notPromise', column: 27 }],
      },
      {
        code: 'type LabelsDataAccess = { listLabels() }',
        errors: [{ messageId: 'notPromise' }],
      },
      {
        code: 'type LabelsDataAccess = Base & { a(): Promise<void> } & { b(): void; c: () => number }',
        errors: [{ messageId: 'notPromise' }, { messageId: 'notPromise' }],
      },
      {
        code: 'type LabelsDataAccess = { listLabels(): PromiseLike<Label[]> }',
        errors: [{ messageId: 'notPromise' }],
      },
    ],
  },
)

const QUERY_IMPORT =
  "import { useQuery, useQueryClient } from '@tanstack/react-query'\n"

ruleTester.run('screen-props-only', rules['screen-props-only'], {
  valid: [
    `function LoginRoot() {
      const vm = useLoginViewModel()
      return <LoginScreen state={vm.state} onSubmit={vm.submit} />
    }
    function LoginScreen({ state, onSubmit }: { state: LoginState; onSubmit: () => void }) {
      const { t } = useTranslation('auth')
      return <form onSubmit={onSubmit}>{t(state.title)}</form>
    }`,
    `${QUERY_IMPORT}function BoardListRoot() {
      const query = useQuery(options)
      const client = useQueryClient()
      return <BoardListScreen boards={query.data} client={client} />
    }`,
    `function LabelRow() {
      const vm = useLabelRowViewModel()
      return <li>{vm.name}</li>
    }`,
    `const ImportScreen = ({ state }: ImportScreenProps) => {
      const [open, setOpen] = useState(false)
      return <div onClick={() => setOpen(!open)}>{state.name}</div>
    }
    type ImportScreenProps = { state: ImportState }`,
    `function LabelsPageScreen(props: { onBack: () => void }) {
      const vm = { a: 1 }
      return <div>{vm.a}</div>
    }`,
    `function CardDetailScreen() {
      const id = useId()
      return <div id={id} />
    }`,
  ],
  invalid: [
    {
      code: `function LabelsPageScreen() {
        const vm = useLabelsPageViewModel()
        return <div>{vm.state.title}</div>
      }`,
      errors: [{ messageId: 'dataHook', line: 2 }],
    },
    {
      code: `const ImportScreen = () => {
        useImportViewModel()
        return null
      }`,
      errors: [{ messageId: 'dataHook' }],
    },
    {
      code: `const ImportScreen = function () {
        useImportViewModel()
        return null
      }`,
      errors: [{ messageId: 'dataHook' }],
    },
    {
      code: `function CardDetailScreen() {
        const dataAccess = useCardsDataAccess()
        return <div>{String(dataAccess)}</div>
      }`,
      errors: [{ messageId: 'dataHook' }],
    },
    {
      code: `${QUERY_IMPORT}function BoardListScreen() {
        const query = useQuery(options)
        const client = useQueryClient()
        return <div>{String(query.data)}{String(client)}</div>
      }`,
      errors: [{ messageId: 'dataHook' }, { messageId: 'dataHook' }],
    },
    {
      code: `import { useQuery as q } from '@tanstack/react-query'
      function BoardListScreen() {
        const query = q(options)
        return <div>{String(query.data)}</div>
      }`,
      errors: [{ messageId: 'dataHook' }],
    },
    {
      code: `function LoginRoot() {
        const vm = useLoginViewModel()
        return <LoginScreen state={vm.state} />
      }
      function LoginScreen() {
        const vm = useLoginViewModel()
        return <div>{vm.state.email}</div>
      }`,
      errors: [{ messageId: 'dataHook', line: 6 }],
    },
    {
      code: `function LoginScreen({ viewModel }: { viewModel: LoginViewModel }) {
        return <div>{viewModel.state.email}</div>
      }`,
      errors: [{ messageId: 'viewModelProp' }],
    },
    {
      code: `function LoginScreen({ viewModel }: LoginScreenProps) {
        return <div>{viewModel.state.email}</div>
      }
      type LoginScreenProps = Base & { viewModel: Inner }
      type Inner = { nested: ReturnType<typeof f> | LoginViewModel }`,
      errors: [{ messageId: 'viewModelProp' }],
    },
    {
      code: `type A = { b: B }
      type B = { a: A; vm: Auth.LoginViewModel }
      const LoginScreen = (props: A) => <div>{String(props)}</div>`,
      errors: [{ messageId: 'viewModelProp' }],
    },
  ],
})

const TEST_SOURCE = "it('works', () => {})"

ruleTester.run('test-location', rules['test-location'], {
  valid: [
    { code: TEST_SOURCE, filename: 'src/a/x.test.tsx' },
    { code: TEST_SOURCE, filename: 'scripts/x.test.ts' },
    { code: TEST_SOURCE, filename: 'src/features/tests-helpers/x.test.ts' },
    { code: TEST_SOURCE, filename: 'src\\features\\labels\\x.test.ts' },
  ],
  invalid: [
    {
      code: TEST_SOURCE,
      filename: 'src/a/__tests__/x.test.ts',
      errors: [{ messageId: 'misplaced' }],
    },
    {
      code: TEST_SOURCE,
      filename: 'tests/x.test.ts',
      errors: [{ messageId: 'misplaced' }],
    },
    {
      code: TEST_SOURCE,
      filename: 'src/a/tests/x.test.ts',
      errors: [{ messageId: 'misplaced' }],
    },
    {
      code: TEST_SOURCE,
      filename: 'foo.test.ts',
      errors: [{ messageId: 'misplaced' }],
    },
    {
      code: TEST_SOURCE,
      filename: 'e2e/x.test.ts',
      errors: [{ messageId: 'misplaced' }],
    },
    {
      code: TEST_SOURCE,
      filename: 'src\\a\\__tests__\\x.test.ts',
      errors: [{ messageId: 'misplaced' }],
    },
  ],
})

ruleTester.run('no-hardcoded-text', rules['no-hardcoded-text'], {
  valid: [
    '<p>{t("empty.title")}</p>',
    '<IconButton label={t("close")} icon={CloseIcon} />',
    '<span>·</span>',
    '<span> — </span>',
    '<span>{count} / 10</span>',
    '<p>\n  {t("a")}\n</p>',
    '<Button variant="primary" type="submit" />',
    '<div className="flex gap-2" data-testid="board" role="list" />',
    '<input aria-label={label} placeholder={`${prefix}`} />',
    '<img alt="" />',
    '<input placeholder="…" title={`—`} />',
    '<input aria-labelledby="title-id" />',
  ],
  invalid: [
    {
      code: '<p>No boards yet</p>',
      errors: [{ messageId: 'hardcodedText', line: 1, column: 4 }],
    },
    {
      code: '<IconButton label="Close" icon={CloseIcon} />',
      errors: [{ messageId: 'hardcodedText', column: 19 }],
    },
    {
      code: '<input aria-label="Search" />',
      errors: [{ messageId: 'hardcodedText' }],
    },
    {
      code: '<input placeholder={`Search`} />',
      errors: [{ messageId: 'hardcodedText' }],
    },
    {
      code: '<input placeholder={"Search"} />',
      errors: [{ messageId: 'hardcodedText' }],
    },
    {
      code: '<div aria-description="More" title="Hint" />',
      errors: [{ messageId: 'hardcodedText' }, { messageId: 'hardcodedText' }],
    },
    {
      code: '<img alt="Logo" />',
      errors: [{ messageId: 'hardcodedText' }],
    },
    {
      code: '<span>Größe</span>',
      errors: [{ messageId: 'hardcodedText' }],
    },
    {
      code: '<span>{count} items</span>',
      errors: [{ messageId: 'hardcodedText' }],
    },
  ],
})
