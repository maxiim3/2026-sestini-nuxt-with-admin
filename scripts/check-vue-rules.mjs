import { readdir, readFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { parse } from 'vue/compiler-sfc'

const ROOT = process.cwd()
const APP_DIR = join(ROOT, 'app')

async function walkVue(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const e of entries) {
    const full = join(dir, e.name)
    if (e.isDirectory()) files.push(...await walkVue(full))
    else if (e.isFile() && e.name.endsWith('.vue')) files.push(full)
  }
  return files
}

function isAtelier(rel) {
  return rel.startsWith('app/pages/atelier/')
    || rel.startsWith('app/components/admin/')
    || rel.startsWith('app/components/print/')
    || rel === 'app/layouts/admin.vue'
}

const files = await walkVue(APP_DIR)
const errors = []
const tracks = []

for (const file of files) {
  const rel = relative(ROOT, file)
  const source = await readFile(file, 'utf8')
  const { descriptor } = parse(source, { filename: rel })
  const template = descriptor.template?.content ?? ''
  const script = `${descriptor.script?.content ?? ''}\n${descriptor.scriptSetup?.content ?? ''}`

  if (/console\.log\s*\(/.test(script)) {
    errors.push(`${rel}: console.log interdit`)
  }
  if (/posthog\.capture\s*\(/.test(script)) {
    errors.push(`${rel}: utiliser data-track au lieu de posthog.capture direct`)
  }
  if (!isAtelier(rel) && /\b(crema|nero|rosso|lino|pietra|fumo|oliva|oro|abricot)\b/.test(template)) {
    // Signalement informatif pour la migration prod (n'échoue que si --strict-prod est passé)
    if (process.argv.includes('--strict-prod')) {
      errors.push(`${rel}: jeton Crema & Nero détecté hors atelier`)
    }
  }

  for (const m of template.matchAll(/data-track="([^"]+)"([^>]*)/g)) {
    const attrs = m[2] ?? ''
    const props = [...attrs.matchAll(/data-track-([a-z0-9-]+)=/gi)].map(p => p[1])
    tracks.push({ file: rel, event: m[1], props })
  }
}

console.log(`check:vue — ${files.length} fichiers .vue analysés, ${tracks.length} événements data-track recensés :`)
for (const t of tracks) {
  console.log(`  - ${t.event} (${t.props.join(', ') || 'aucune prop'}) [${t.file}]`)
}

if (errors.length) {
  console.error('\nErreurs détectées :')
  for (const err of errors) console.error(`  ✗ ${err}`)
  process.exit(1)
}
