export type OpenApiSchema = {
  $ref?: string
  type?: string
  format?: string
  description?: string
  enum?: unknown[]
  properties?: Record<string, OpenApiSchema>
  items?: OpenApiSchema
  allOf?: OpenApiSchema[]
  oneOf?: OpenApiSchema[]
  anyOf?: OpenApiSchema[]
  additionalProperties?: boolean | OpenApiSchema
  [key: string]: unknown
}

export type OpenApiMediaType = {
  schema?: OpenApiSchema
  [key: string]: unknown
}

export type OpenApiContent = Record<string, OpenApiMediaType>

export type OpenApiOperation = {
  requestBody?: { content?: OpenApiContent; [key: string]: unknown }
  responses?: Record<
    string,
    { content?: OpenApiContent; [key: string]: unknown }
  >
  [key: string]: unknown
}

export type OpenApiDocument = {
  openapi: string
  paths?: Record<string, Record<string, OpenApiOperation>>
  components?: {
    schemas?: Record<string, OpenApiSchema>
    [key: string]: unknown
  }
  [key: string]: unknown
}

const COMPONENT_PREFIX = '#/components/schemas/'
const COMPOSITIONS = ['allOf', 'oneOf', 'anyOf'] as const

type Walk = {
  components: Record<string, OpenApiSchema>
  visited: Set<string>
}

function looseString(schema: OpenApiSchema): OpenApiSchema {
  return schema.description === undefined
    ? { type: 'string' }
    : { type: 'string', description: schema.description }
}

function loosenRef(
  ref: string,
  schema: OpenApiSchema,
  walk: Walk,
): OpenApiSchema {
  if (!ref.startsWith(COMPONENT_PREFIX)) return schema
  const name = ref.slice(COMPONENT_PREFIX.length)
  const target = walk.components[name]
  if (target === undefined) return schema
  if (target.enum !== undefined) return { type: 'string' }
  if (!walk.visited.has(name)) {
    walk.visited.add(name)
    walk.components[name] = loosen(target, walk)
  }
  return schema
}

function loosenChildren(schema: OpenApiSchema, walk: Walk): void {
  const { properties, items, additionalProperties } = schema
  if (properties !== undefined) {
    for (const [key, property] of Object.entries(properties)) {
      properties[key] = loosen(property, walk)
    }
  }
  if (items !== undefined) schema.items = loosen(items, walk)
  if (typeof additionalProperties === 'object') {
    schema.additionalProperties = loosen(additionalProperties, walk)
  }
  for (const keyword of COMPOSITIONS) {
    const members = schema[keyword]
    if (members !== undefined)
      schema[keyword] = members.map((member) => loosen(member, walk))
  }
}

function loosen(schema: OpenApiSchema, walk: Walk): OpenApiSchema {
  if (schema.$ref !== undefined) return loosenRef(schema.$ref, schema, walk)
  if (schema.enum !== undefined) return looseString(schema)
  loosenChildren(schema, walk)
  return schema
}

function responseMediaTypes(document: OpenApiDocument): OpenApiMediaType[] {
  return Object.values(document.paths ?? {})
    .flatMap((pathItem) => Object.values(pathItem))
    .flatMap((operation) => Object.values(operation.responses ?? {}))
    .flatMap((response) => Object.values(response.content ?? {}))
}

/**
 * Returns a copy of the spec in which every enum reachable from a response
 * schema is a plain string, so new enum values from the backend don't fail
 * parsing. Enums reachable only from request bodies stay strict.
 */
export function looseResponseEnums(spec: OpenApiDocument): OpenApiDocument {
  const result = structuredClone(spec)
  const walk: Walk = {
    components: result.components?.schemas ?? {},
    visited: new Set(),
  }
  for (const media of responseMediaTypes(result)) {
    if (media.schema !== undefined) media.schema = loosen(media.schema, walk)
  }
  return result
}
