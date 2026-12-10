import fs from 'node:fs'
import path from 'node:path'

const source =
  '/Users/philipplackner/IdeaProjects/cardigan/app/src/test/resources/openapi/openapi.json'
const target = path.resolve(import.meta.dirname, '..', 'api', 'openapi.json')

if (!fs.existsSync(source)) {
  console.error(
    `api:sync: the backend spec snapshot is missing at ${source}. Check out the backend repo there and make sure its OpenAPI snapshot is committed.`,
  )
  process.exit(1)
}

fs.mkdirSync(path.dirname(target), { recursive: true })
fs.copyFileSync(source, target)
console.log(
  `api:sync: copied ${source} to ${path.relative(process.cwd(), target)}`,
)
