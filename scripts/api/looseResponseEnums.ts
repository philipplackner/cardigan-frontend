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

/**
 * Returns a copy of the spec in which every enum reachable from a response
 * schema is a plain string, so new enum values from the backend don't fail
 * parsing. Enums reachable only from request bodies stay strict.
 */
export function looseResponseEnums(_spec: OpenApiDocument): OpenApiDocument {
  throw new Error('not implemented')
}
