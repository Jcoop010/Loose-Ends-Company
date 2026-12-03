import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
export const repoRoot = path.resolve(here, '..')

const ALLOWED_EXTENSIONS = new Set(['.js', '.mjs', '.cjs', '.json'])

export function findApiImportProblems(root = repoRoot) {
  const apiRoot = path.join(root, 'api')
  const problems = []
  if (!fs.existsSync(apiRoot)) return problems
  for (const file of walk(apiRoot)) {
    if (!/\.(mjs|cjs|js|ts)$/.test(file)) continue
    const text = fs.readFileSync(file, 'utf8')
    const specifiers = [...text.matchAll(/\b(?:import|export)\s+(?:[^'";]*?\s+from\s+)?['"]([^'"]+)['"]/g)].map(match => match[1])
    const requires = [...text.matchAll(/\brequire\(\s*['"]([^'"]+)['"]\s*\)/g)].map(match => match[1])
    for (const specifier of [...specifiers, ...requires]) {
      const rel = path.relative(root, file)
      if (specifier.includes('/src/') || specifier === 'src' || specifier.startsWith('src/')) {
        problems.push(`${rel} imports ${specifier} from src`)
        continue
      }
      if (!specifier.startsWith('.')) {
        problems.push(`${rel} imports package ${specifier}; API routes must stay self-contained`)
        continue
      }
      const ext = path.extname(specifier)
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        problems.push(`${rel} imports ${specifier} without a Node-resolvable extension`)
        continue
      }
      const resolved = path.resolve(path.dirname(file), specifier)
      if (!fs.existsSync(resolved)) {
        problems.push(`${rel} imports missing module ${specifier}`)
        continue
      }
      if (resolved.split(path.sep).includes('src')) {
        problems.push(`${rel} resolves ${specifier} into src`)
      }
    }
  }
  return problems
}

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, acc)
    else acc.push(full)
  }
  return acc
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const problems = findApiImportProblems()
  if (problems.length > 0) {
    console.error(problems.join('\n'))
    process.exit(1)
  }
  console.log('API routes import only resolvable local modules.')
}
