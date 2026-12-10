import { describe, expect, it } from 'vitest'
import {
  looseResponseEnums,
  type OpenApiDocument,
  type OpenApiSchema,
} from './looseResponseEnums.ts'

function jsonContent(schema: OpenApiSchema) {
  return { 'application/json': { schema } }
}

function responding(schema: OpenApiSchema) {
  return {
    responses: { '200': { description: 'OK', content: jsonContent(schema) } },
  }
}

function accepting(schema: OpenApiSchema) {
  return {
    requestBody: { content: jsonContent(schema) },
    responses: { '204': { description: 'No Content' } },
  }
}

function aDocument(
  paths: OpenApiDocument['paths'],
  schemas: Record<string, OpenApiSchema> = {},
): OpenApiDocument {
  return {
    openapi: '3.0.1',
    info: { title: 'Test', version: '1' },
    paths,
    components: { schemas },
  }
}

function responseSchema(
  document: OpenApiDocument,
  path: string,
): OpenApiSchema | undefined {
  return document.paths?.[path]?.get?.responses?.['200']?.content?.[
    'application/json'
  ]?.schema
}

function component(document: OpenApiDocument, name: string) {
  return document.components?.schemas?.[name]
}

const ref = (name: string): OpenApiSchema => ({
  $ref: `#/components/schemas/${name}`,
})

function sharedEnumDocument(): OpenApiDocument {
  return aDocument(
    {
      '/labels/{id}': { get: responding(ref('LabelDto')) },
      '/labels': { post: accepting(ref('CreateLabelRequest')) },
    },
    {
      Color: { type: 'string', enum: ['RED', 'BLUE'] },
      LabelDto: {
        type: 'object',
        properties: { color: ref('Color'), name: { type: 'string' } },
      },
      CreateLabelRequest: {
        type: 'object',
        properties: { color: ref('Color'), name: { type: 'string' } },
      },
    },
  )
}

describe('looseResponseEnums', () => {
  // tests.md: web-api-client C31
  it('turns an inline response enum into a plain string and keeps its description', () => {
    const spec = aDocument({
      '/labels/{id}': {
        get: responding({
          type: 'object',
          properties: {
            color: {
              type: 'string',
              enum: ['RED', 'BLUE'],
              description: 'Label color',
            },
            name: { type: 'string' },
          },
        }),
      },
    })

    const result = looseResponseEnums(spec)

    const properties = responseSchema(result, '/labels/{id}')?.properties
    expect(properties?.color).toStrictEqual({
      type: 'string',
      description: 'Label color',
    })
    expect(properties?.name).toStrictEqual({ type: 'string' })
  })

  // tests.md: web-api-client C32
  it('inlines a referenced enum as string for responses and keeps the component strict for requests', () => {
    const result = looseResponseEnums(sharedEnumDocument())

    expect(component(result, 'LabelDto')?.properties?.color).toStrictEqual({
      type: 'string',
    })
    expect(component(result, 'Color')).toStrictEqual({
      type: 'string',
      enum: ['RED', 'BLUE'],
    })
    expect(
      component(result, 'CreateLabelRequest')?.properties?.color,
    ).toStrictEqual(ref('Color'))
  })

  // tests.md: web-api-client C33
  it('leaves schemas that only request bodies reach untouched', () => {
    const schemas: Record<string, OpenApiSchema> = {
      RefreshTokenTransportDto: { type: 'string', enum: ['COOKIE', 'BODY'] },
      LoginRequest: {
        type: 'object',
        properties: { refreshTokenTransport: ref('RefreshTokenTransportDto') },
      },
      UpdateLabelRequest: {
        type: 'object',
        properties: {
          color: { type: 'string', enum: ['RED', 'BLUE'] },
          name: { type: 'string' },
        },
      },
      StatusDto: { type: 'object', properties: { ok: { type: 'boolean' } } },
    }
    const spec = aDocument(
      {
        '/auth/login': { post: accepting(ref('LoginRequest')) },
        '/labels/{id}': { put: accepting(ref('UpdateLabelRequest')) },
        '/status': { get: responding(ref('StatusDto')) },
      },
      schemas,
    )
    const before = structuredClone(schemas)

    const result = looseResponseEnums(spec)

    expect(component(result, 'RefreshTokenTransportDto')).toStrictEqual(
      before.RefreshTokenTransportDto,
    )
    expect(component(result, 'UpdateLabelRequest')).toStrictEqual(
      before.UpdateLabelRequest,
    )
  })

  const anEnum = (): OpenApiSchema => ({ type: 'string', enum: ['A'] })

  // tests.md: web-api-client C34
  it.each<{
    via: string
    schemas: Record<string, OpenApiSchema>
    response: OpenApiSchema
    reached: (result: OpenApiDocument) => unknown
  }>([
    {
      via: 'items',
      schemas: {},
      response: { type: 'array', items: anEnum() },
      reached: (r: OpenApiDocument) => responseSchema(r, '/things')?.items,
    },
    {
      via: 'an allOf member',
      schemas: {},
      response: { allOf: [anEnum()] },
      reached: (r: OpenApiDocument) => responseSchema(r, '/things')?.allOf?.[0],
    },
    {
      via: 'a oneOf member',
      schemas: {},
      response: { oneOf: [anEnum()] },
      reached: (r: OpenApiDocument) => responseSchema(r, '/things')?.oneOf?.[0],
    },
    {
      via: 'an anyOf member',
      schemas: {},
      response: { anyOf: [anEnum()] },
      reached: (r: OpenApiDocument) => responseSchema(r, '/things')?.anyOf?.[0],
    },
    {
      via: 'additionalProperties',
      schemas: {},
      response: { type: 'object', additionalProperties: anEnum() },
      reached: (r: OpenApiDocument) =>
        responseSchema(r, '/things')?.additionalProperties,
    },
    {
      via: 'properties of a component referenced from items',
      schemas: {
        Item: { type: 'object', properties: { kind: anEnum() } },
      },
      response: { type: 'array', items: ref('Item') },
      reached: (r: OpenApiDocument) => component(r, 'Item')?.properties?.kind,
    },
  ])('finds an enum reached through $via', ({ schemas, response, reached }) => {
    const spec = aDocument(
      { '/things': { get: responding(response) } },
      schemas,
    )

    const result = looseResponseEnums(spec)

    expect(reached(result)).toStrictEqual({ type: 'string' })
  })

  // tests.md: web-api-client C35
  it('terminates on a $ref cycle and still loosens the enum in it', () => {
    const spec = aDocument(
      { '/nodes/{id}': { get: responding(ref('Node')) } },
      {
        Node: {
          type: 'object',
          properties: {
            kind: { type: 'string', enum: ['A', 'B'] },
            children: { type: 'array', items: ref('Node') },
          },
        },
      },
    )

    const result = looseResponseEnums(spec)

    const node = component(result, 'Node')
    expect(node?.properties?.kind).toStrictEqual({ type: 'string' })
    expect(node?.properties?.children?.items).toStrictEqual(ref('Node'))
  })

  // tests.md: web-api-client C36
  it('loosens an object component that a request and a response share', () => {
    const spec = aDocument(
      {
        '/switches': {
          get: responding(ref('Shared')),
          post: accepting(ref('Shared')),
        },
      },
      {
        Shared: {
          type: 'object',
          properties: { state: { type: 'string', enum: ['ON', 'OFF'] } },
        },
      },
    )

    const result = looseResponseEnums(spec)

    expect(component(result, 'Shared')?.properties?.state).toStrictEqual({
      type: 'string',
    })
  })

  // tests.md: web-api-client C37
  it('returns a copy and leaves the input document unchanged', () => {
    const spec = sharedEnumDocument()
    const before = structuredClone(spec)

    const result = looseResponseEnums(spec)

    expect(spec).toStrictEqual(before)
    expect(result).not.toBe(spec)
    expect(result.components?.schemas).not.toBe(spec.components?.schemas)
  })
})
