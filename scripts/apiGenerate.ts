import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@hey-api/openapi-ts'
import {
  looseResponseEnums,
  type OpenApiDocument,
} from './api/looseResponseEnums.ts'

const repoRoot = path.resolve(import.meta.dirname, '..')
const specPath = path.join(repoRoot, 'api', 'openapi.json')
const defaultOutputDir = path.join(repoRoot, 'src', 'core', 'api', 'generated')
const wideIntegerFormats = new Set(['int64', 'uint64'])

function dropWideIntegerFormats(node: unknown): void {
  if (Array.isArray(node)) {
    node.forEach(dropWideIntegerFormats)
    return
  }
  if (node === null || typeof node !== 'object') return
  const record = node as Record<string, unknown>
  if (
    record.type === 'integer' &&
    typeof record.format === 'string' &&
    wideIntegerFormats.has(record.format)
  ) {
    delete record.format
  }
  Object.values(record).forEach(dropWideIntegerFormats)
}

function preparedSpec(): OpenApiDocument {
  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8')) as OpenApiDocument
  const patched = looseResponseEnums(spec)
  // hey-api turns int64 into z.coerce.bigint(), which accepts "100" and returns 100n.
  dropWideIntegerFormats(patched)
  return patched
}

/** Generates the Zod schemas and TS types for `api/openapi.json` into `outputDir`. */
export async function generateApi(
  outputDir: string = defaultOutputDir,
): Promise<void> {
  await createClient({
    input: preparedSpec() as Record<string, unknown>,
    output: {
      path: outputDir,
      entryFile: false,
      tsConfigPath: path.join(repoRoot, 'tsconfig.app.json'),
    },
    logs: { file: false, level: 'warn' },
    plugins: [
      { name: '@hey-api/typescript' },
      {
        name: 'zod',
        definitions: { name: '{{name}}Schema', case: 'camelCase' },
        requests: false,
        responses: false,
        webhooks: false,
      },
    ],
  })
}

if (import.meta.main) {
  await generateApi()
}
