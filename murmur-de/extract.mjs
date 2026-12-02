// Collects the user-visible English texts of Murmur's web app: JSX text, text-like JSX attributes and
// string literals that look like sentences. Prints JSON {text: [files]}.
import ts from 'typescript'
import {readFileSync, readdirSync, statSync} from 'node:fs'
import {join, relative} from 'node:path'
const root = process.argv[2]
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? (n === 'vendor' ? [] : walk(p)) : /\.(tsx?|mts)$/.test(n) && !/\.test\./.test(n) ? [p] : [] })
const attrs = new Set(['title', 'placeholder', 'aria-label', 'label', 'alt', 'description', 'hint', 'tooltip', 'emptyText', 'confirmLabel', 'cancelLabel'])
const out = new Map()
const add = (t, f) => { t = t.replace(/\s+/g, ' ').trim(); if (!/[A-Za-z]{2}/.test(t)) return; (out.get(t) ?? out.set(t, new Set()).get(t)).add(f) }
// Only what the app itself loads, from src/main.tsx on: not the dev playgrounds
import {existsSync} from 'node:fs'
import {dirname, resolve} from 'node:path'
const resolveImport = (from, spec) => {
  let base
  if (spec.startsWith('@/')) base = join(root, 'src', spec.slice(2))
  else if (spec.startsWith('@shared/')) base = join(root, 'shared', spec.slice(8))
  else if (spec.startsWith('.')) base = resolve(dirname(from), spec)
  else return undefined
  for (const c of [base, base + '.ts', base + '.tsx', join(base, 'index.ts'), join(base, 'index.tsx')]) if (existsSync(c) && statSync(c).isFile()) return c
}
const reachable = new Set()
const queue = [join(root, 'src/main.tsx')]
while (queue.length) {
  const file = queue.pop()
  if (reachable.has(file) || !/\.(tsx?|mts)$/.test(file)) continue
  reachable.add(file)
  const text = readFileSync(file, 'utf8')
  for (const m of text.matchAll(/(?:import|export)[^'"]*?from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|import\s+['"]([^'"]+)['"]/g)) {
    const target = resolveImport(file, m[1] ?? m[2] ?? m[3])
    if (target) queue.push(target)
  }
}
for (const file of [...reachable].filter((f) => f.includes('/src/') || f.includes('/shared/'))) {
  const src = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const f = relative(root, file)
  const visit = (n) => {
    if (ts.isJsxText(n)) add(n.text, f)
    else if (ts.isJsxAttribute(n) && n.initializer && ts.isStringLiteral(n.initializer)) {
      // Known text attributes always; any other attribute only when it reads like a sentence or a label
      const name = n.name.getText(), value = n.initializer.text
      const technical = /^(className|class|href|src|id|key|type|role|name|value|d|viewBox|fill|stroke|to|rel|target|autoComplete|inputMode|enterKeyHint|variant|size|tone|side|align|as|icon|lang|method|pattern|accept|htmlFor|form|data-.*|on[A-Z].*)$/
      if (attrs.has(name) || (!technical.test(name) && /^[A-Z][^{}<>]*[a-z]/.test(value) && /\s/.test(value))) add(value, f)
    }
    else if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) && !ts.isImportDeclaration(n.parent) && !ts.isJsxAttribute(n.parent)) {
      const t = n.text
      if (/^[A-Z][^\n]*[a-z]/.test(t) && /\s/.test(t) && !/^[A-Z_]+$/.test(t) && !/[{};<>]|=>|\bfunction\b/.test(t)) add(t, f)
    } else if (ts.isTemplateExpression(n)) {
      const t = n.head.text + n.templateSpans.map((s, i) => `{${i}}` + s.literal.text).join('')
      if (/^[A-Z][^\n]*[a-z]/.test(t) && /\s[a-z]/.test(t) && !/[;<>]|=>/.test(t)) add(t, f)
    }
    ts.forEachChild(n, visit)
  }
  visit(src)
}
console.log(JSON.stringify(Object.fromEntries([...out].map(([t, fs]) => [t, [...fs]])), null, 1))
