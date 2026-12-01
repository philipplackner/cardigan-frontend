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

/**
 * Local ESLint rules for the architecture checks that built-in rules can't express.
 */
export const architecturePlugin = {
  meta: { name: 'architecture' },
  rules: {
    'data-access-returns-promise': dataAccessReturnsPromise,
  },
}
