// Run: node src/styles.test.mjs
// Every stylesheet loads on every page, so a desk style that starts with a class the home page
// also uses will restyle the home page. This has broken the history strip before.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8')
const onLanding = new Set([...read('Landing.jsx').matchAll(/className=(?:"([^"]+)"|\{([^}]*)\})/g)]
  .flatMap(([, plain, code]) => (plain ?? [...code.matchAll(/'([^']*)'/g)].map((m) => m[1]).join(' ')).split(/\s+/))
  .filter((name) => /^[a-z][\w-]*$/i.test(name)))

const shared = new Set(['deeper']) // the same link on both pages, on purpose
const clashes = []
for (const file of ['styles.css', 'desk.css', 'sidebar.css', 'agent.css']) {
  const css = read(file).replace(/\/\*[\s\S]*?\*\//g, '')
  for (const [, selectors] of css.matchAll(/([^{}]+)\{/g))
    for (const selector of selectors.split(',')) {
      const first = selector.trim().match(/^\.([\w-]+)/)?.[1]
      if (onLanding.has(first) && !shared.has(first)) clashes.push(`${file}: ${selector.trim()}`)
    }
}
assert.ok(onLanding.has('track') && onLanding.has('film'), 'the home page classes were found')
assert.deepEqual(clashes, [])
console.log('Style checks passed.')
