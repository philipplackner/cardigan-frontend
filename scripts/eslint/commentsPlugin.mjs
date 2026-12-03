const FUNCTION_TYPES = new Set([
  'FunctionDeclaration',
  'FunctionExpression',
  'ArrowFunctionExpression',
])
const TYPE_DECLARATIONS = new Set([
  'TSTypeAliasDeclaration',
  'TSInterfaceDeclaration',
  'TSEnumDeclaration',
])
const EXPORT_DECLARATIONS = new Set([
  'ExportNamedDeclaration',
  'ExportDefaultDeclaration',
  'ExportAllDeclaration',
  'TSExportAssignment',
])

function isDocComment(comment) {
  return comment.type === 'Block' && comment.value.startsWith('*')
}

function documentedNode(sourceCode, comment) {
  const token = sourceCode.getTokenAfter(comment)
  if (!token) return undefined
  let node = sourceCode.getNodeByRangeIndex(token.range[0])
  if (!node || node.type === 'Program') return undefined
  while (
    node.parent &&
    node.parent.type !== 'Program' &&
    node.parent.range[0] === node.range[0]
  ) {
    node = node.parent
  }
  return node
}

function isPrivateMember(node) {
  return (
    (node.type === 'MethodDefinition' ||
      node.type === 'PropertyDefinition' ||
      node.type === 'TSAbstractMethodDefinition' ||
      node.type === 'TSAbstractPropertyDefinition' ||
      node.type === 'AccessorProperty') &&
    (node.accessibility === 'private' || node.key?.type === 'PrivateIdentifier')
  )
}

function topLevelStatement(node) {
  let current = node
  while (current.parent && current.parent.type !== 'Program') {
    current = current.parent
  }
  return current
}

function declaredNames(statement) {
  if (statement.type === 'VariableDeclaration') {
    return statement.declarations
      .filter((declarator) => declarator.id.type === 'Identifier')
      .map((declarator) => declarator.id.name)
  }
  return statement.id?.type === 'Identifier' ? [statement.id.name] : []
}

function exportedNamesOf(program) {
  const names = new Set()
  for (const statement of program.body) {
    if (
      statement.type === 'ExportNamedDeclaration' &&
      !statement.declaration &&
      !statement.source
    ) {
      for (const specifier of statement.specifiers) {
        if (specifier.local.type === 'Identifier') {
          names.add(specifier.local.name)
        }
      }
    }
    if (
      statement.type === 'ExportDefaultDeclaration' &&
      statement.declaration.type === 'Identifier'
    ) {
      names.add(statement.declaration.name)
    }
  }
  return names
}

function isWithin(inner, outer) {
  return inner.range[0] >= outer.range[0] && inner.range[1] <= outer.range[1]
}

// Types an export uses count as public: their docs show wherever the export is used.
function reachableTypes(sourceCode, program, exportedNames) {
  const exportStatements = program.body.filter(
    (statement) =>
      EXPORT_DECLARATIONS.has(statement.type) ||
      declaredNames(statement).some((name) => exportedNames.has(name)),
  )
  const candidates = program.body
    .filter((statement) => TYPE_DECLARATIONS.has(statement.type))
    .filter((statement) => !exportStatements.includes(statement))
    .map((statement) => ({
      statement,
      references: sourceCode
        .getDeclaredVariables(statement)
        .flatMap((variable) => variable.references)
        .map((reference) => reference.identifier),
    }))
  const reachable = new Set()
  const roots = [...exportStatements]
  let changed = true
  while (changed) {
    changed = false
    for (const { statement, references } of candidates) {
      if (reachable.has(statement)) continue
      const used = references.some((identifier) =>
        roots.some((root) => root !== statement && isWithin(identifier, root)),
      )
      if (used) {
        reachable.add(statement)
        roots.push(statement)
        changed = true
      }
    }
  }
  return reachable
}

function returningFunction(node) {
  let current = node
  while (
    current.parent?.type === 'ObjectExpression' ||
    current.parent?.type === 'Property'
  ) {
    current = current.parent
  }
  if (current === node || current.type !== 'ObjectExpression') return undefined
  const { parent } = current
  if (parent.type === 'ArrowFunctionExpression' && parent.body === current) {
    return parent
  }
  if (parent.type !== 'ReturnStatement') return undefined
  let fn = parent.parent
  while (fn && !FUNCTION_TYPES.has(fn.type)) fn = fn.parent
  return fn
}

function isPrivate(node, exportedNames, reachable) {
  // Members of a returned object share the function's visibility, like its return type does.
  const returning = returningFunction(node)
  for (let current = node; current; current = current.parent) {
    if (isPrivateMember(current)) return true
    if (
      current !== node &&
      current !== returning &&
      FUNCTION_TYPES.has(current.type)
    ) {
      return true
    }
  }
  const statement = topLevelStatement(node)
  if (EXPORT_DECLARATIONS.has(statement.type)) return false
  if (statement.declare) return false
  if (declaredNames(statement).some((name) => exportedNames.has(name))) {
    return false
  }
  return !reachable.has(statement)
}

const noPrivateDoc = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Doc comments only document exported API, not private declarations.',
    },
    schema: [],
    messages: {
      privateDoc:
        'Doc comments are only for exported API. Delete this comment, or turn it into a short `//` why-comment.',
    },
  },
  create(context) {
    const { sourceCode } = context
    return {
      Program(program) {
        const docs = sourceCode.getAllComments().filter(isDocComment)
        if (docs.length === 0) return
        const exportedNames = exportedNamesOf(program)
        const reachable = reachableTypes(sourceCode, program, exportedNames)
        for (const comment of docs) {
          const node = documentedNode(sourceCode, comment)
          if (node && isPrivate(node, exportedNames, reachable)) {
            context.report({ loc: comment.loc, messageId: 'privateDoc' })
          }
        }
      },
    }
  },
}

const DIRECTIVE =
  /^(eslint-|eslint\s|@ts-|prettier-ignore|Stryker\s|v8 ignore|istanbul\s|globals?\s|exported\s)/u
const KEEP_PREFIXES = ['why:', 'Break vectors:']
const MAX_LINES = 3
const MAX_LENGTH = 150

function commentText(comment) {
  return comment.value
    .split('\n')
    .map((line) => line.replace(/^\s*\*?\s*/u, '').trimEnd())
    .filter((line) => line !== '')
    .join(' ')
}

function commentGroups(sourceCode) {
  const groups = []
  let current
  for (const comment of sourceCode.getAllComments()) {
    const text = commentText(comment)
    if (isDocComment(comment) || DIRECTIVE.test(text)) {
      current = undefined
      continue
    }
    const continues =
      comment.type === 'Line' &&
      current?.type === 'Line' &&
      current.loc.end.line === comment.loc.start.line - 1 &&
      sourceCode.text.slice(current.range[1], comment.range[0]).trim() === ''
    if (continues) {
      current.texts.push(text)
      current.range = [current.range[0], comment.range[1]]
      current.loc = { start: current.loc.start, end: comment.loc.end }
      continue
    }
    current = {
      type: comment.type,
      texts: [text],
      range: comment.range,
      loc: comment.loc,
    }
    groups.push(current)
  }
  return groups
}

const longComment = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Long comments usually describe what the code does. Keep a real why-comment by starting it with `why:`.',
    },
    schema: [],
    messages: {
      longComment:
        'Long comment. If it describes what the code does, remove it. If it is a real why-comment, keep it and start it with `why:`.',
    },
  },
  create(context) {
    return {
      Program() {
        for (const group of commentGroups(context.sourceCode)) {
          const text = group.texts.join(' ')
          if (KEEP_PREFIXES.some((prefix) => text.startsWith(prefix))) continue
          const lines = group.loc.end.line - group.loc.start.line + 1
          if (lines >= MAX_LINES || text.length >= MAX_LENGTH) {
            context.report({ loc: group.loc, messageId: 'longComment' })
          }
        }
      },
    }
  },
}

/**
 * Local ESLint rules for doc comments and inline comments.
 */
export const commentsPlugin = {
  meta: { name: 'comments' },
  rules: {
    'no-private-doc': noPrivateDoc,
    'long-comment': longComment,
  },
}
