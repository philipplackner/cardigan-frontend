import path from 'node:path'

function isPromiseType(typeAnnotation) {
  return (
    typeAnnotation?.type === 'TSTypeReference' &&
    typeAnnotation.typeName.type === 'Identifier' &&
    typeAnnotation.typeName.name === 'Promise'
  )
}

function* functionMembers(typeNode) {
  if (typeNode.type === 'TSIntersectionType') {
    for (const part of typeNode.types) yield* functionMembers(part)
    return
  }
  if (typeNode.type !== 'TSTypeLiteral') return
  for (const member of typeNode.members) {
    if (member.type === 'TSMethodSignature') {
      yield { node: member, returnType: member.returnType }
    } else if (
      member.type === 'TSPropertySignature' &&
      member.typeAnnotation?.typeAnnotation.type === 'TSFunctionType'
    ) {
      yield {
        node: member,
        returnType: member.typeAnnotation.typeAnnotation.returnType,
      }
    }
  }
}

const dataAccessReturnsPromise = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Every method of a *DataAccess type declares a Promise return type.',
    },
    schema: [],
    messages: { notPromise: 'DataAccess methods return a Promise.' },
  },
  create(context) {
    return {
      TSTypeAliasDeclaration(node) {
        if (!node.id.name.endsWith('DataAccess')) return
        for (const { node: member, returnType } of functionMembers(
          node.typeAnnotation,
        )) {
          if (!isPromiseType(returnType?.typeAnnotation)) {
            context.report({
              node: member.key ?? member,
              messageId: 'notPromise',
            })
          }
        }
      },
    }
  },
}

const SCREEN_NAME = /Screen$/
const DATA_HOOK_NAME = /^use\w*(ViewModel|DataAccess)$/
const FUNCTION_TYPES = new Set([
  'FunctionDeclaration',
  'FunctionExpression',
  'ArrowFunctionExpression',
])

function screenName(fn) {
  if (fn.type === 'FunctionDeclaration') return fn.id?.name
  const { parent } = fn
  if (parent.type === 'VariableDeclarator' && parent.id.type === 'Identifier') {
    return parent.id.name
  }
  return fn.id?.name
}

function isScreen(fn) {
  return SCREEN_NAME.test(screenName(fn) ?? '')
}

function closestFunction(node) {
  let current = node.parent
  while (current && !FUNCTION_TYPES.has(current.type)) current = current.parent
  return current
}

function typeAliasesOf(program) {
  const aliases = new Map()
  for (const statement of program.body) {
    const declaration =
      statement.type === 'ExportNamedDeclaration'
        ? statement.declaration
        : statement
    if (declaration?.type === 'TSTypeAliasDeclaration') {
      aliases.set(declaration.id.name, declaration.typeAnnotation)
    }
  }
  return aliases
}

function queryHooksOf(program) {
  const hooks = new Set()
  for (const statement of program.body) {
    if (
      statement.type !== 'ImportDeclaration' ||
      statement.source.value !== '@tanstack/react-query'
    ) {
      continue
    }
    for (const specifier of statement.specifiers) {
      if (
        specifier.type === 'ImportSpecifier' &&
        specifier.imported.type === 'Identifier' &&
        specifier.imported.name.startsWith('use')
      ) {
        hooks.add(specifier.local.name)
      }
    }
  }
  return hooks
}

function referencedTypeName(typeName) {
  if (typeName.type === 'Identifier') return typeName.name
  if (typeName.type === 'TSQualifiedName') return typeName.right.name
  return undefined
}

const screenPropsOnly = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Screens get their data through props, not from view-model, query or DataAccess hooks.',
    },
    schema: [],
    messages: {
      dataHook:
        'Screens get their data through props; call view-model, query and DataAccess hooks in the Root.',
      viewModelProp:
        'Screens get their data through props; pass state and callbacks instead of a view-model.',
    },
  },
  create(context) {
    const { visitorKeys } = context.sourceCode
    let queryHooks = new Set()
    let aliases = new Map()

    function childNodesOf(node) {
      return (visitorKeys[node.type] ?? [])
        .flatMap((key) => [node[key]].flat())
        .filter((child) => child && typeof child.type === 'string')
    }

    function isViewModelReference(typeNode, visited) {
      if (typeNode.type !== 'TSTypeReference') return false
      const name = referencedTypeName(typeNode.typeName)
      if (name?.endsWith('ViewModel')) return true
      if (!name || !aliases.has(name) || visited.has(name)) return false
      visited.add(name)
      return findViewModelReference(aliases.get(name), visited) !== undefined
    }

    function findViewModelReference(typeNode, visited) {
      if (isViewModelReference(typeNode, visited)) return typeNode
      for (const child of childNodesOf(typeNode)) {
        const found = findViewModelReference(child, visited)
        if (found) return found
      }
      return undefined
    }

    function checkProps(fn) {
      if (!isScreen(fn)) return
      const annotation = fn.params[0]?.typeAnnotation?.typeAnnotation
      if (!annotation) return
      const found = findViewModelReference(annotation, new Set())
      if (found) context.report({ node: found, messageId: 'viewModelProp' })
    }

    return {
      Program(node) {
        aliases = typeAliasesOf(node)
        queryHooks = queryHooksOf(node)
      },
      FunctionDeclaration: checkProps,
      FunctionExpression: checkProps,
      ArrowFunctionExpression: checkProps,
      CallExpression(node) {
        if (node.callee.type !== 'Identifier') return
        const { name } = node.callee
        if (!DATA_HOOK_NAME.test(name) && !queryHooks.has(name)) return
        const fn = closestFunction(node)
        if (fn && isScreen(fn)) {
          context.report({ node: node.callee, messageId: 'dataHook' })
        }
      },
    }
  },
}

const TEST_FOLDERS = new Set(['__tests__', 'tests'])
const TEST_ROOTS = new Set(['src', 'scripts'])

const testLocation = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Test files sit next to the code they test, under src/ or scripts/.',
    },
    schema: [],
    messages: {
      misplaced:
        'Tests sit next to the code they test, under src/ or scripts/.',
    },
  },
  create(context) {
    return {
      Program(node) {
        const segments = path
          .relative(context.cwd, context.filename)
          .replaceAll('\\', '/')
          .split('/')
        const folders = segments.slice(0, -1)
        if (
          !TEST_ROOTS.has(folders[0]) ||
          folders.some((folder) => TEST_FOLDERS.has(folder))
        ) {
          context.report({ node, messageId: 'misplaced' })
        }
      },
    }
  },
}

const TEXT_PROPS = new Set([
  'aria-label',
  'aria-description',
  'placeholder',
  'title',
  'alt',
  'label',
])
const LETTER = /\p{L}/u

function staticText(value) {
  if (value?.type === 'JSXExpressionContainer')
    return staticText(value.expression)
  if (value?.type === 'Literal' && typeof value.value === 'string') {
    return value.value
  }
  if (value?.type === 'TemplateLiteral' && value.expressions.length === 0) {
    return value.quasis[0].value.cooked
  }
  return undefined
}

const noHardcodedText = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'User-facing text in JSX comes from a translation, not a literal.',
    },
    schema: [],
    messages: {
      hardcodedText: 'Use a translation (t from react-i18next) for UI text.',
    },
  },
  create(context) {
    return {
      JSXText(node) {
        if (LETTER.test(node.value)) {
          context.report({ node, messageId: 'hardcodedText' })
        }
      },
      JSXAttribute(node) {
        if (node.name.type !== 'JSXIdentifier') return
        if (!TEXT_PROPS.has(node.name.name)) return
        const text = staticText(node.value)
        if (text !== undefined && LETTER.test(text)) {
          context.report({ node: node.value, messageId: 'hardcodedText' })
        }
      },
    }
  },
}

const DISABLE_DIRECTIVE = /^\s*eslint-disable(?:-line|-next-line)?(?=\s|$)/u
const REASON_SEPARATOR = /\s-{2,}(?:\s|$)/u

const disableNeedsReason = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Every eslint-disable comment names the rules it turns off and gives a reason after --.',
    },
    schema: [],
    messages: {
      missingRule: 'Name the rule this comment turns off.',
      missingReason: 'Add `-- <reason>` saying why the rule is turned off.',
    },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          const match = DISABLE_DIRECTIVE.exec(comment.value)
          if (!match) continue
          const [rules, ...reasons] = comment.value
            .slice(match[0].length)
            .split(REASON_SEPARATOR)
          if (rules.trim() === '') {
            context.report({ loc: comment.loc, messageId: 'missingRule' })
          }
          if (reasons.join('').trim() === '') {
            context.report({ loc: comment.loc, messageId: 'missingReason' })
          }
        }
      },
    }
  },
}

/**
 * Local ESLint rules for the architecture checks that built-in rules can't express.
 */
export const architecturePlugin = {
  meta: { name: 'architecture' },
  rules: {
    'data-access-returns-promise': dataAccessReturnsPromise,
    'screen-props-only': screenPropsOnly,
    'test-location': testLocation,
    'no-hardcoded-text': noHardcodedText,
    'disable-needs-reason': disableNeedsReason,
  },
}
