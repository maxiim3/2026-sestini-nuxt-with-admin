#!/usr/bin/env node
/**
 * Client en ligne de commande du serveur MCP de Mich Pizza.
 * Aucune règle métier ici : chaque commande appelle un outil MCP (ou l'import de photo) et affiche sa réponse.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { parseArgs } from 'node:util'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'

const DEFAULT_URL = 'https://www.mich-pizza.fr/mcp'
const HELP = `Usage : pnpm mich <commande> [options]

  status                                 Ce qui est en ligne, derniers changements, brouillons, accès
  tools                                  Outils disponibles
  call <outil> [json]                    Appeler un outil avec ses arguments
  preview <json>                         Avant/après d'une liste d'opérations, sans rien écrire
  drafts [list]                          Brouillons en attente
  drafts show <id>                       Avant/après d'un brouillon
  drafts publish <id> [--confirm]        Publier un brouillon (--confirm requis si sensible)
  drafts discard <id>                    Rejeter un brouillon
  undo <id> [--publish]                  Annuler un changement publié (brouillon par défaut)
  media add <fichier> [--alt texte] [--tags a,b]
  backup [fichier]                       Sauvegarde JSON, dans un nouveau fichier ou sur la sortie standard

<json> : le texte JSON, @fichier.json, ou - pour l'entrée standard

  --json      Réponse et erreurs en JSON
  --confirm   Confirme explicitement la publication d'un brouillon sensible
  --help      Cette aide

Environnement
  MICH_MCP_TOKEN   Jeton Bearer configuré sur le serveur (obligatoire)
  MICH_MCP_URL     Serveur visé (${DEFAULT_URL} par défaut)

Codes de sortie : 0 réussi, 1 échec, 2 commande mal écrite, 3 publication demandée mais restée en brouillon`

class CliError extends Error {
  constructor(message, code = 1) {
    super(message)
    this.code = code
  }
}
const usage = message => new CliError(`${message}\nAide : pnpm mich --help`, 2)

const token = process.env.MICH_MCP_TOKEN?.trim()
/** Aucun jeton ne doit sortir à l'écran, même repris dans un message d'erreur */
const redact = text => (token ? String(text).replaceAll(token, '[jeton]') : String(text)).replace(/\bmich_[\w-]{20,}/g, '[jeton]')
const print = value => process.stdout.write(`${redact(typeof value === 'string' ? value : JSON.stringify(value, null, 2))}\n`)

function serverUrl() {
  const raw = process.env.MICH_MCP_URL?.trim() || DEFAULT_URL
  let url
  try {
    url = new URL(raw)
  }
  catch {
    throw usage('MICH_MCP_URL n\'est pas une adresse valide')
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) throw usage('MICH_MCP_URL doit commencer par https:// (http:// est réservé à localhost) : le jeton circulerait en clair')
  return url
}

function requireToken() {
  if (!token) throw usage('MICH_MCP_TOKEN est vide. Définissez cette variable d\'environnement avec le jeton Bearer configuré sur le serveur.')
  return token
}

/** Erreur réseau ou HTTP, en clair */
function explain(error, url) {
  if (error instanceof CliError) return error
  const text = `${error?.message ?? error} ${error?.cause?.message ?? ''} ${error?.cause?.code ?? ''}`
  if (error?.code === 401 || /\b401\b|Jeton MCP invalide|Jeton MCP manquant/.test(text)) return new CliError('Jeton refusé : vérifiez la valeur de MICH_MCP_TOKEN.')
  if (error?.code === 503 || /\b503\b|MICH_MCP_TOKEN/.test(text)) return new CliError('Serveur MCP non configuré : MICH_MCP_TOKEN est absent côté serveur.')
  if (/fetch failed|ECONNREFUSED|ENOTFOUND|ETIMEDOUT/.test(text)) return new CliError(`Serveur injoignable : ${url.origin}`)
  return new CliError(error?.message ?? String(error))
}

async function withClient(fn) {
  const url = serverUrl()
  const headers = { Authorization: `Bearer ${requireToken()}` }
  const client = new Client({ name: 'mich-cli', version: '1.0.0' })
  try {
    await client.connect(new StreamableHTTPClientTransport(url, { requestInit: { headers } }))
    return await fn(client)
  }
  catch (error) {
    throw explain(error, url)
  }
  finally {
    await client.close().catch(() => {})
  }
}

async function callTool(name, args = {}) {
  const result = await withClient(client => client.callTool({ name, arguments: args }))
  const text = (result.content ?? []).filter(c => c.type === 'text').map(c => c.text).join('\n')
  if (result.isError) throw new CliError(text.replace(/^Erreur : /, '') || `L'outil ${name} a échoué`)
  try {
    return JSON.parse(text)
  }
  catch {
    return text
  }
}

async function readJson(source) {
  let text = source
  if (source === '-') {
    text = ''
    for await (const chunk of process.stdin.setEncoding('utf8')) text += chunk
  }
  else if (source.startsWith('@')) {
    text = await readFile(source.slice(1), 'utf8').catch(() => {
      throw new CliError(`Fichier illisible : ${source.slice(1)}`)
    })
  }
  try {
    return JSON.parse(text)
  }
  catch (error) {
    throw usage(`JSON invalide : ${error.message}`)
  }
}

async function uploadMedia(path, { alt, tags }) {
  const url = new URL('/api/agent/media', serverUrl())
  const authorization = `Bearer ${requireToken()}`
  const data = await readFile(path).catch(() => {
    throw new CliError(`Fichier illisible : ${path}`)
  })
  const body = new FormData()
  body.set('file', new Blob([data]), basename(path))
  if (alt) body.set('alt', alt)
  if (tags) body.set('tags', tags)
  try {
    const res = await fetch(url, { method: 'POST', headers: { authorization }, body })
    const answer = await res.json().catch(() => null)
    if (res.ok && answer) return answer
    if (res.status === 401) throw new CliError('Jeton refusé : vérifiez la valeur de MICH_MCP_TOKEN.')
    if (res.status === 503) throw new CliError('Serveur MCP non configuré : MICH_MCP_TOKEN est absent côté serveur.')
    if (res.status === 413 && !answer?.error && !answer?.data?.message) throw new CliError('Image trop lourde pour le serveur')
    throw new CliError(answer?.error ?? answer?.data?.message ?? `Le serveur a répondu ${res.status}`)
  }
  catch (error) {
    throw explain(error, url)
  }
}

// ─── Affichage ────────────────────────────────────────────────────────────

const changeLines = changes => changes.length
  ? changes.flatMap(c => [`- ${c.name} (${c.action})`, ...c.details.map(d => `    ${d}`)])
  : ['Aucune différence avec le contenu actuel.']

const showPreview = p => [
  ...(p.title ? [p.title, ''] : []),
  ...changeLines(p.changes),
  ...(p.stale ? ['', `Périmé : ${p.stale}`] : []),
  ...(p.needsConfirmation?.length ? ['', `Confirmation explicite requise (--confirm) : ce changement ${p.needsConfirmation.join(' ; ')}`] : []),
].join('\n')

const draftLines = drafts => drafts.length ? drafts.map(d => `- ${d.changesetId}  ${d.title} (${d.by ?? 'inconnu'})`) : ['Aucun brouillon en attente.']

function showStatus(s) {
  const { today } = s.tonight
  return [
    `${s.brand.name}${s.demoDatabase ? ' (base de démonstration)' : ''}`,
    `Ce soir : ${today.open ? `ouvert, ${[today.location?.city, today.opensAt].filter(Boolean).join(' à partir de ')}` : 'fermé'}`,
    `Carte : ${s.activeMenu?.name ?? 'aucune'}`,
    `Accès : ${s.access.label ?? 'owner'} (${s.access.role ?? 'owner'})`,
    '',
    'Brouillons',
    ...draftLines(s.pendingDrafts),
    '',
    'Derniers changements',
    ...(s.recentChanges.length ? s.recentChanges.map(c => `- ${c.changesetId}  ${c.title} (${c.publishedBy ?? c.by ?? 'inconnu'})`) : ['Aucun.']),
  ].join('\n')
}

const showWrite = r => [r.message, '', ...changeLines(r.changes ?? []), '', `Identifiant : ${r.changesetId}`].join('\n')

// ─── Commandes ────────────────────────────────────────────────────────────

/** Renvoie { data, text } : data pour --json, text pour la lecture ; code pour une sortie différente de 0 */
async function run([command, ...args], options) {
  const [first, second] = args
  const atMost = (n) => {
    if (args.length > n) throw usage(`Trop d'arguments pour « ${command} »`)
  }
  const only = (...names) => {
    const extra = Object.keys(options).find(o => !['json', ...names].includes(o))
    if (extra) throw usage(`--${extra} ne s'applique pas à « ${command} »`)
  }

  switch (command) {
    case 'status': {
      only()
      atMost(0)
      const data = await callTool('site_overview')
      return { data, text: showStatus(data) }
    }
    case 'tools': {
      only()
      atMost(0)
      const { tools } = await withClient(client => client.listTools())
      return { data: tools, text: tools.map(t => `${t.name}\n    ${t.description}`).join('\n') }
    }
    case 'call': {
      only()
      atMost(2)
      if (!first) throw usage('Indiquez le nom de l\'outil')
      const input = second ? await readJson(second) : {}
      const data = await callTool(first, input)
      return { data, code: input?.publish && data?.status === 'draft' ? 3 : 0 }
    }
    case 'preview': {
      only()
      atMost(1)
      if (!first) throw usage('Indiquez les opérations')
      const input = await readJson(first)
      const data = await callTool('preview_operations', { operations: Array.isArray(input) ? input : input?.operations })
      return { data, text: showPreview(data) }
    }
    case 'drafts': {
      if (!first || first === 'list') {
        only()
        atMost(1)
        const { pendingDrafts } = await callTool('site_overview')
        return { data: pendingDrafts, text: draftLines(pendingDrafts).join('\n') }
      }
      if (!['show', 'publish', 'discard'].includes(first)) throw usage('Sous-commandes : list, show, publish, discard')
      if (first === 'publish') only('confirm')
      else only()
      atMost(2)
      if (!second) throw usage('Indiquez l\'identifiant du brouillon')
      if (first === 'show') {
        const data = await callTool('preview_operations', { changesetId: second })
        return { data, text: showPreview(data) }
      }
      const data = await callTool('decide_draft', {
        changesetId: second,
        action: first,
        ...(first === 'publish' && options.confirm ? { confirmSensitive: true } : {}),
      })
      return { data, text: first === 'publish' ? 'Brouillon publié. Visible sur le site d\'ici une minute.' : 'Brouillon rejeté.' }
    }
    case 'undo': {
      only('publish')
      atMost(1)
      if (!first) throw usage('Indiquez l\'identifiant du changement (voir status)')
      const data = await callTool('undo_change', { changesetId: first, publish: Boolean(options.publish) })
      return { data, text: showWrite(data), code: options.publish && data.status === 'draft' ? 3 : 0 }
    }
    case 'media': {
      only('alt', 'tags')
      atMost(2)
      if (first !== 'add' || !second) throw usage('Indiquez le fichier : media add <fichier>')
      const data = await uploadMedia(second, options)
      return { data, text: `Photo importée : ${data.url}\nPour l'associer à une pizza, placez cette adresse dans imageUrl.` }
    }
    case 'backup': {
      only()
      atMost(1)
      const data = await callTool('export_backup')
      if (!first) return { data }
      // wx : une sauvegarde existante n'est jamais écrasée
      await writeFile(first, `${JSON.stringify(data, null, 2)}\n`, { flag: 'wx' }).catch((error) => {
        throw new CliError(error.code === 'EEXIST' ? `${first} existe déjà : choisissez un autre nom` : `Écriture impossible : ${first}`)
      })
      return { data: { file: first }, text: `Sauvegarde enregistrée : ${first}` }
    }
    default:
      throw usage(command ? `Commande inconnue : ${command}` : 'Indiquez une commande')
  }
}

const asJson = process.argv.includes('--json')
try {
  let parsed
  try {
    parsed = parseArgs({
      allowPositionals: true,
      options: {
        json: { type: 'boolean' },
        confirm: { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
        publish: { type: 'boolean' },
        alt: { type: 'string' },
        tags: { type: 'string' },
      },
    })
  }
  catch (error) {
    throw usage(error.message)
  }
  if (parsed.values.help) {
    print(HELP)
  }
  else {
    const { data, text, code = 0 } = await run(parsed.positionals, { ...parsed.values })
    print(asJson || text === undefined ? data : text)
    process.exitCode = code
  }
}
catch (error) {
  const message = redact(error?.message ?? error)
  process.stderr.write(asJson ? `${JSON.stringify({ error: message })}\n` : `Erreur : ${message}\n`)
  process.exitCode = error instanceof CliError ? error.code : 1
}
