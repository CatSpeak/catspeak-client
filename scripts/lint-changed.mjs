#!/usr/bin/env node
/**
 * Lint only changed files, comparing each diagnostic against the same file at the
 * base ref. Pre-existing errors in a touched file (e.g. ClassCard.jsx) do not fail
 * the gate; a new error/warning does.
 *
 * Usage:
 *   node scripts/lint-changed.mjs                 # working tree vs HEAD
 *   node scripts/lint-changed.mjs --base origin/main
 *   node scripts/lint-changed.mjs --files a.js b.jsx
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'

const argv = process.argv.slice(2)
let base = 'HEAD'
let fileArgs = null

for (let i = 0; i < argv.length; i += 1) {
  const arg = argv[i]
  if (arg === '--base') {
    base = argv[i + 1] || 'HEAD'
    i += 1
  } else if (arg === '--files') {
    fileArgs = []
    while (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
      fileArgs.push(argv[i + 1])
      i += 1
    }
  } else if (arg === '--help' || arg === '-h') {
    console.log('Usage: node scripts/lint-changed.mjs [--base <ref>] [--files <files...>]')
    process.exit(0)
  } else {
    console.error(`Unknown argument: ${arg}`)
    process.exit(2)
  }
}

const repo = process.cwd()
const isLocal = base === 'HEAD'
const lintable = (file) => /\.(js|jsx|ts|tsx|mjs|cjs)$/.test(file)
const normalize = (file) => file.replace(/\\/g, '/').replace(/^"|"$/g, '')

function git(args, input) {
  return execFileSync('git', args, {
    cwd: repo,
    encoding: 'utf8',
    input,
    maxBuffer: 50 * 1024 * 1024,
  })
}

function changedFiles() {
  if (fileArgs) return [...new Set(fileArgs.map(normalize).filter(lintable))]
  if (isLocal) {
    const out = git(['status', '--porcelain'])
    const files = []
    for (const line of out.split(/\r?\n/)) {
      if (!line || line.length < 4) continue
      let file = line.slice(3).trim()
      if (file.includes(' -> ')) file = file.split(' -> ').pop()
      file = normalize(file)
      if (lintable(file)) files.push(file)
    }
    const untracked = git(['ls-files', '--others', '--exclude-standard'])
    for (const file of untracked.split(/\r?\n/).map(normalize)) {
      if (lintable(file)) files.push(file)
    }
    return [...new Set(files)]
  }
  const out = git(['diff', '--name-only', `${base}...HEAD`])
  return [...new Set(out.split(/\r?\n/).map(normalize).filter(lintable))]
}

function eslintCurrent(files) {
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'
  const result = spawnSync(npx, ['eslint', '--format', 'json', ...files], {
    cwd: repo,
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024,
    shell: process.platform === 'win32',
  })
  if (result.status === 2) {
    console.error(result.stderr || 'ESLint configuration/fatal error')
    process.exit(2)
  }
  const text = (result.stdout || '').trim()
  if (!text) return []
  try {
    return JSON.parse(text)
  } catch (error) {
    console.error('Could not parse ESLint JSON output.')
    console.error(text.slice(0, 2000))
    process.exit(2)
  }
}

function eslintBaseline(file) {
  let content
  try {
    content = git(['show', `${base}:${file}`])
  } catch {
    return []
  }
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'
  const result = spawnSync(
    npx,
    ['eslint', '--format', 'json', '--stdin', '--stdin-filename', file],
    {
      cwd: repo,
      input: content,
      encoding: 'utf8',
      maxBuffer: 50 * 1024 * 1024,
      shell: process.platform === 'win32',
    },
  )
  if (result.status === 2) {
    console.error(result.stderr || `ESLint fatal error on baseline ${file}`)
    process.exit(2)
  }
  const text = (result.stdout || '').trim()
  if (!text) return []
  try {
    return JSON.parse(text)
  } catch {
    return []
  }
}

function relativePath(absolutePath) {
  if (!absolutePath) return ''
  const prefix = repo.endsWith(path.sep) ? repo : repo + path.sep
  return normalize(absolutePath.startsWith(prefix) ? absolutePath.slice(prefix.length) : absolutePath)
}

const diagnosticKey = (message) =>
  `${message.severity}|${message.ruleId || message.messageId || message.message}`

function countByKey(results) {
  const counts = new Map()
  for (const result of results) {
    for (const message of result.messages || []) {
      const key = diagnosticKey(message)
      counts.set(key, (counts.get(key) || 0) + 1)
    }
  }
  return counts
}

const files = changedFiles().filter((file) => existsSync(path.resolve(repo, file)))

if (files.length === 0) {
  console.log('Lint changed: no changed JS/JSX/TS/TSX files.')
  process.exit(0)
}

const currentResults = eslintCurrent(files)
const baselineResults = []
for (const result of currentResults) {
  if ((result.messages || []).length > 0) {
    baselineResults.push(...eslintBaseline(relativePath(result.filePath)))
  }
}

const currentCounts = countByKey(currentResults)
const baselineCounts = countByKey(baselineResults)

let newErrors = 0
let newWarnings = 0
const newDiagnostics = []
const remainingBaseline = new Map(baselineCounts)

for (const result of currentResults) {
  for (const message of result.messages || []) {
    const key = diagnosticKey(message)
    const left = remainingBaseline.get(key) || 0
    if (left > 0) {
      remainingBaseline.set(key, left - 1)
      continue
    }
    if (message.severity === 2) newErrors += 1
    else newWarnings += 1
    newDiagnostics.push({
      file: result.filePath,
      line: message.line,
      column: message.column,
      rule: message.ruleId || message.messageId || '(parse)',
      severity: message.severity === 2 ? 'error' : 'warning',
      message: message.message,
    })
  }
}

const sum = (counts, severity) => {
  let total = 0
  for (const [key, value] of counts) {
    if (key.startsWith(`${severity}|`)) total += value
  }
  return total
}

console.log(
  `Lint scope: ${files.length} changed file(s) vs ${base}; ` +
    `current ${sum(currentCounts, 2)} errors / ${sum(currentCounts, 1)} warnings; ` +
    `baseline ${sum(baselineCounts, 2)} / ${sum(baselineCounts, 1)}; ` +
    `new ${newErrors} errors / ${newWarnings} warnings.`,
)

if (newDiagnostics.length > 0) {
  console.error('\nNew lint diagnostics:')
  for (const diagnostic of newDiagnostics.slice(0, 40)) {
    console.error(
      `  ${diagnostic.file}:${diagnostic.line}:${diagnostic.column}  ` +
        `${diagnostic.severity}  ${diagnostic.rule}  ${diagnostic.message}`,
    )
  }
  if (newDiagnostics.length > 40) console.error(`  ... ${newDiagnostics.length - 40} more`)
  process.exit(1)
}

console.log('Lint changed: PASS (no new errors/warnings).')
