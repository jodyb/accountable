// PreToolUse hook for the reviewer subagent: allow only shell commands that read.
// An allowlist, since there are too many ways to write to list them all. A command may
// chain or pipe several parts, and each part must be allowed on its own.
import { readFileSync } from 'node:fs'

const input = JSON.parse(readFileSync(0, 'utf8') || '{}')
const command = (input.tool_input?.command ?? '').trim()

const READ_COMMANDS = new Set([
  'cat',
  'head',
  'tail',
  'wc',
  'ls',
  'grep',
  'rg',
  'sort',
  'uniq',
  'cut',
  'tr',
  'diff',
  'jq',
  'echo',
  'pwd',
  'file',
  'stat',
  'find',
])

const GIT_READS = new Set([
  'diff',
  'log',
  'show',
  'status',
  'rev-parse',
  'merge-base',
  'ls-files',
  'ls-tree',
  'blame',
  'grep',
  'shortlog',
  'cat-file',
  'describe',
  'branch',
])

// `gh <area> <action>` pairs that only read from GitHub.
const GH_READS = new Set(['pr view', 'pr diff', 'pr list', 'pr checks', 'run list', 'run view'])

// Flags that turn an otherwise read-only command into one that writes or runs other commands.
const WRITING_FLAGS = {
  find: /(^|\s)-(delete|exec|execdir|ok|okdir|fprint\w*|fls)\b/,
  'git branch':
    /(^|\s)(-[dDmMcC]\b|--(delete|move|copy|set-upstream|unset-upstream|edit-description)\b)/,
  'git diff': /(^|\s)--output\b/,
  'git log': /(^|\s)--output\b/,
  'git show': /(^|\s)--output\b/,
}

function partIsReadOnly(part) {
  const words = part.trim().split(/\s+/)
  const [name, sub, action] = words
  if (name === 'git') {
    // `git branch` alone lists; with a name it creates one.
    if (sub === 'branch' && words.slice(2).some((w) => !w.startsWith('-'))) {
      const listing =
        words.includes('--list') || words.includes('--contains') || words.includes('--merged')
      if (!listing) return false
    }
    return GIT_READS.has(sub) && !WRITING_FLAGS[`git ${sub}`]?.test(part)
  }
  if (name === 'gh') return GH_READS.has(`${sub} ${action}`)
  return READ_COMMANDS.has(name) && !WRITING_FLAGS[name]?.test(part)
}

function reason() {
  if (/`|\$\(/.test(command)) return 'command substitution is not allowed'
  // Writing to a file; sending output to /dev/null or merging stderr into stdout is fine.
  const redirects = command.replace(/\d?>\s*\/dev\/null|\d?>&\d/g, '')
  if (/>/.test(redirects)) return 'redirecting output to a file is not allowed'
  const parts = command.split(/\|\|?|&&|;/).filter((p) => p.trim() !== '')
  const bad = parts.find((p) => !partIsReadOnly(p))
  return bad === undefined ? null : `"${bad.trim().split(/\s+/)[0]}" is not on the read-only list`
}

const why = command === '' ? null : reason()
if (why) {
  process.stderr.write(
    `The reviewer only runs commands that read (${why}). ` +
      'Use git diff, git log, git show, grep and the like, or the Read and Grep tools.\n',
  )
  process.exit(2)
}
process.exit(0)
