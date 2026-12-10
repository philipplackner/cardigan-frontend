import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { generateApi } from './apiGenerate.ts'

const repoRoot = path.resolve(import.meta.dirname, '..')
const committedDir = path.join(repoRoot, 'src', 'core', 'api', 'generated')
const ignoredFiles = new Set(['.gitkeep'])

function listFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !ignoredFiles.has(entry.name))
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)))
    .sort()
}

function differences(expectedDir: string, actualDir: string): string[] {
  const expected = listFiles(expectedDir)
  const actual = listFiles(actualDir)
  const all = [...new Set([...expected, ...actual])].sort()
  return all.flatMap((file) => {
    const shown = path.relative(repoRoot, path.join(actualDir, file))
    if (!actual.includes(file)) return [`missing: ${shown}`]
    if (!expected.includes(file))
      return [`not generated from the spec: ${shown}`]
    const same = fs
      .readFileSync(path.join(expectedDir, file))
      .equals(fs.readFileSync(path.join(actualDir, file)))
    return same ? [] : [`differs: ${shown}`]
  })
}

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cardigan-api-check-'))
try {
  await generateApi(tempDir)
  const found = differences(tempDir, committedDir)
  if (found.length > 0) {
    console.error(
      'api:check: src/core/api/generated/ is out of date with api/openapi.json.',
    )
    found.forEach((line) => console.error(`  ${line}`))
    console.error(
      'Run npm run api:generate and commit the result. Never edit generated files.',
    )
    process.exitCode = 1
  } else {
    console.log('api:check: src/core/api/generated/ matches api/openapi.json.')
  }
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true })
}
