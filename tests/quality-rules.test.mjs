import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadSrcModule, readSrc } from './helpers/load-src-module.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '..')

const TEXT_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.css',
  '.html',
  '.txt',
  '.json',
  '.md',
  '.svg',
])

function collectTextFiles(dirPath, acc = []) {
  if (!fs.existsSync(dirPath)) return acc
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name)
    if (entry.isDirectory()) {
      collectTextFiles(fullPath, acc)
    } else if (TEXT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      acc.push(fullPath)
    }
  }
  return acc
}

// Rule A: Brand Lock — never allow "Loose Ends Co." anywhere in src/ or public/
const brandViolations = []
for (const rootDir of [path.join(repoRoot, 'src'), path.join(repoRoot, 'public')]) {
  for (const filePath of collectTextFiles(rootDir)) {
    const content = fs.readFileSync(filePath, 'utf8')
    if (content.includes('Loose Ends Co.')) {
      brandViolations.push(path.relative(repoRoot, filePath).replace(/\\/g, '/'))
    }
  }
}
assert.deepEqual(
  brandViolations,
  [],
  `Forbidden "Loose Ends Co." found in: ${brandViolations.join(', ')} (always write "Loose Ends OS").`,
)

// Rule B: /overview regression guards (pluralization, exact cents, slider ticks, MCP console, 4x2 grid)
const autonomySrc = readSrc('src/features/overview/AutonomyUndoModule.tsx')
assert.equal(autonomySrc.includes('1 entries'), false, 'AutonomyUndoModule must never hardcode "1 entries"')
assert.match(
  autonomySrc,
  /ledger\.length === 1 \? 'entry' : 'entries'/,
  'AutonomyUndoModule must pluralize entry/entries dynamically',
)
assert.equal(
  /import\s*\{[^}]*\bformatCents\b[^}]*\}\s*from\s*'\.\.\/\.\.\/lib\/format'/.test(autonomySrc),
  false,
  'AutonomyUndoModule must use formatExactCents instead of formatCents',
)
assert.ok(
  autonomySrc.includes('2500 - MIN_AUTONOMY_CAP_DOLLARS'),
  'AutonomyUndoModule must position the $2,500 slider tick at its true mathematical offset',
)

const snapSrc = readSrc('src/features/overview/SnapRouteModule.tsx')
assert.equal(
  /import\s*\{[^}]*\bformatCents\b[^}]*\}\s*from\s*'\.\.\/\.\.\/lib\/format'/.test(snapSrc),
  false,
  'SnapRouteModule must use formatExactCents instead of formatCents',
)
assert.equal(
  /\.toFixed\(2\)/.test(snapSrc),
  false,
  'SnapRouteModule must not use raw .toFixed(2) formatting for currency',
)
assert.match(snapSrc, /formatExactCents\(/, 'SnapRouteModule must format amounts with formatExactCents')

const tcoSrc = readSrc('src/features/overview/TcoCalculatorModule.tsx')
assert.ok(
  tcoSrc.includes('25 - MIN_TEAM_USERS'),
  'TcoCalculatorModule must position the 25 users slider tick at its true mathematical offset',
)

const mcpSrc = readSrc('src/features/overview/LiveMcpConsole.tsx')
assert.ok(mcpSrc.includes('activeAction'), 'LiveMcpConsole must track activeAction for button highlighting')
assert.ok(mcpSrc.includes('aria-pressed'), 'LiveMcpConsole must expose aria-pressed on active RPC button')
assert.ok(
  mcpSrc.includes('whitespace-pre-wrap') && mcpSrc.includes('break-words'),
  'LiveMcpConsole JSON viewer must wrap cleanly with whitespace-pre-wrap and break-words',
)

const engine = loadSrcModule('src/features/overview/overviewEngine.ts')
assert.equal(engine.formatExactCents(3400), '$34.00')
assert.equal(engine.formatExactCents(99900), '$999.00')
assert.equal(engine.formatExactCents(185000), '$1,850.00')

const overviewData = loadSrcModule('src/features/overview/overviewData.ts')
assert.equal(
  overviewData.SURFACE_LAUNCHPAD_ITEMS.length,
  8,
  'SURFACE_LAUNCHPAD_ITEMS must maintain 8 items for a balanced 4x2 grid',
)

// Rule C: Every public route listed in public/llms.txt must have a static file or vercel.json rewrite
const llmsTxt = readFileSyncSafe(path.join(repoRoot, 'public', 'llms.txt'))
const vercelConfig = JSON.parse(readSrc('vercel.json'))
const rewriteSources = new Set((vercelConfig.rewrites || []).map(rule => rule.source))
const urlMatches = [...llmsTxt.matchAll(/https:\/\/(?:www\.)?looseendsos\.app(\/[^\s)]*)/g)]
const missingRoutes = []

for (const match of urlMatches) {
  const rawPath = (match[1] || '/').replace(/[.,;:!?]+$/, '')
  if (!rawPath || rawPath === '/') continue
  const staticPath = path.join(repoRoot, 'public', rawPath.replace(/^\/+/, ''))
  if (fs.existsSync(staticPath)) continue
  if (!rewriteSources.has(rawPath)) {
    missingRoutes.push(rawPath)
  }
}
assert.deepEqual(
  [...new Set(missingRoutes)],
  [],
  `Routes listed in public/llms.txt missing static file or vercel.json rewrite: ${missingRoutes.join(', ')}`,
)

function readFileSyncSafe(filePath) {
  return fs.readFileSync(filePath, 'utf8')
}

const footerSrc = readSrc('src/components/layout/SiteFooter.tsx')
for (const label of ['Security & Architecture', 'Privacy Policy', 'Terms of Service', 'Live Work']) {
  assert.ok(
    footerSrc.includes(`label: '${label}'`),
    `SiteFooter must use Title Case link label: ${label}`,
  )
}

console.log('Quality rules passed: brand lock, /overview regressions, SiteFooter Title Case, and llms.txt route parity')
