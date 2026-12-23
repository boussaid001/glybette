/**
 * Architecture enforcement for the modular monolith.
 *
 * Parses every source file with oxc-parser (the same parser oxlint uses —
 * TypeScript 7 no longer ships a JS compiler API) and verifies the layer
 * rules and the barrel rule, then checks for import cycles.
 * Runs locally and in CI via `npm run lint:arch`.
 *
 * Layer rules:
 *   core    → may import only within core. No react/zustand/konva — it must
 *             stay pure, framework-free TypeScript.
 *   module  → may import core, shared, and files inside its OWN module.
 *             Never other modules, never app. Cross-module communication goes
 *             through ports wired in app/, the typed event bus, or exported
 *             selectors.
 *   shared  → may import core and shared. Never modules, never app.
 *   app     → composition root. May import anything internal.
 *
 * Barrel rule: files outside module <m> may only import exactly
 * `modules/<m>/index.ts` — never anything deeper.
 *
 * Scope note: static imports/re-exports only. Dynamic import() is runtime
 * lazy-loading (used by design for heavy modules) and is not architecture.
 */
import { parseSync } from 'oxc-parser'
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SRC = path.join(root, 'src')

const ALIASES = {
  '@core': path.join(SRC, 'core'),
  '@modules': path.join(SRC, 'modules'),
  '@shared': path.join(SRC, 'shared'),
  '@app': path.join(SRC, 'app'),
}

/** Packages core must never depend on — it is pure TypeScript. */
const CORE_BANNED_PACKAGES = ['react', 'react-dom', 'zustand', 'immer', 'konva', 'react-konva']

function collectFiles(dir) {
  const out = []
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...collectFiles(full))
    else if (/\.(ts|tsx)$/.test(entry) && !/\.test\.(ts|tsx)$/.test(entry)) out.push(full)
  }
  return out
}

function classify(filePath) {
  const relPath = path.relative(SRC, filePath)
  if (relPath.startsWith('core' + path.sep)) return { layer: 'core' }
  if (relPath.startsWith('modules' + path.sep)) {
    const name = relPath.split(path.sep)[1]
    return { layer: 'module', module: name }
  }
  if (relPath.startsWith('shared' + path.sep)) return { layer: 'shared' }
  if (relPath.startsWith('app' + path.sep)) return { layer: 'app' }
  return { layer: 'other' }
}

function resolveSpecifier(specifier, importerFile) {
  let base = null
  if (specifier.startsWith('.')) {
    base = path.resolve(path.dirname(importerFile), specifier)
  } else {
    for (const [alias, target] of Object.entries(ALIASES)) {
      if (specifier === alias || specifier.startsWith(alias + '/')) {
        base = path.join(target, specifier.slice(alias.length))
        break
      }
    }
  }
  if (!base) return null // external package
  for (const candidate of [
    base + '.ts',
    base + '.tsx',
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
  ]) {
    if (existsSync(candidate)) return candidate
  }
  return null // unresolvable internally (css, assets) — not our concern
}

function importSpecifiersOf(filePath) {
  const source = readFileSync(filePath, 'utf8')
  const { program, errors } = parseSync(filePath, source)
  if (errors.length > 0) {
    throw new Error(`parse failure in ${filePath}: ${errors[0].message}`)
  }
  const specifiers = []
  for (const node of program.body) {
    if (node.type === 'ImportDeclaration') {
      specifiers.push(node.source.value)
    }
    if (
      (node.type === 'ExportNamedDeclaration' || node.type === 'ExportAllDeclaration') &&
      node.source
    ) {
      specifiers.push(node.source.value)
    }
  }
  return specifiers
}

function isPublicBarrel(filePath, moduleName) {
  return filePath === path.join(SRC, 'modules', moduleName, 'index.ts')
}

function rel(p) {
  return path.relative(root, p)
}

const files = collectFiles(SRC)
const violations = []
const graph = new Map() // file -> Set(file) for cycle detection

for (const file of files) {
  const importer = classify(file)
  const edges = graph.get(file) ?? new Set()
  graph.set(file, edges)

  for (const specifier of importSpecifiersOf(file)) {
    const resolved = resolveSpecifier(specifier, file)

    if (!resolved) {
      // External package — only the core purity rule applies.
      const pkg = specifier.startsWith('@')
        ? specifier.split('/').slice(0, 2).join('/')
        : specifier.split('/')[0]
      if (importer.layer === 'core' && CORE_BANNED_PACKAGES.includes(pkg)) {
        violations.push(`${rel(file)}: core must not depend on "${pkg}" — core is pure TypeScript`)
      }
      continue
    }

    edges.add(resolved)
    const target = classify(resolved)
    const at = `${rel(file)} → ${specifier}`

    if (importer.layer === 'core' && target.layer !== 'core' && target.layer !== 'other') {
      violations.push(`${at}: core may only import within core`)
    }

    if (importer.layer === 'module') {
      if (target.layer === 'module' && target.module !== importer.module) {
        violations.push(
          `${at}: module "${importer.module}" must not import module "${target.module}" — use ports wired in app/, the event bus, or exported selectors`,
        )
      }
      if (target.layer === 'app') {
        violations.push(`${at}: modules must never import the composition root`)
      }
    }

    if (importer.layer === 'shared' && (target.layer === 'module' || target.layer === 'app')) {
      violations.push(`${at}: shared must not depend on modules or app`)
    }

    // Barrel rule: anything outside module <m> may only touch its index.ts.
    if (target.layer === 'module' && importer.module !== target.module) {
      if (!isPublicBarrel(resolved, target.module)) {
        violations.push(
          `${at}: only the public barrel of module "${target.module}" may be imported from outside`,
        )
      }
    }
  }
}

// Cycle detection over the file-level import graph.
// Codebase graphs are shallow — plain recursive DFS is the right-sized tool.
const cycles = []
const WHITE = 0
const GRAY = 1
const BLACK = 2
const color = new Map()
const stack = []

function visit(node) {
  color.set(node, GRAY)
  stack.push(node)
  for (const next of graph.get(node) ?? []) {
    if (!graph.has(next)) continue
    const c = color.get(next) ?? WHITE
    if (c === GRAY) {
      const cycleStart = stack.indexOf(next)
      cycles.push([...stack.slice(cycleStart), next].map(rel).join(' → '))
    } else if (c === WHITE) {
      visit(next)
    }
  }
  stack.pop()
  color.set(node, BLACK)
}

for (const file of files) {
  if ((color.get(file) ?? WHITE) === WHITE) visit(file)
}

if (cycles.length > 0) {
  for (const cycle of cycles) violations.push(`import cycle: ${cycle}`)
}

if (violations.length > 0) {
  console.error(`\nArchitecture violations (${violations.length}):\n`)
  for (const v of violations) console.error(`  ✗ ${v}`)
  console.error('')
  process.exit(1)
}

console.log(`Architecture check passed — ${files.length} files, no boundary violations, no cycles.`)
