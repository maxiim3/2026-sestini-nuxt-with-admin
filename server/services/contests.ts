import { and, asc, desc, eq, isNotNull, isNull } from 'drizzle-orm'
import { z } from 'zod'
import {
  CONTEST_CONSENT_VERSION,
  CONTEST_STATUSES,
  CONTEST_VILLAGE_LABELS,
  CONTEST_VILLAGE_LOCATIONS,
  CONTEST_VILLAGES,
  DEFAULT_PRIZE_PLAN,
  generatePrizeCode,
  getContestPhase,
  isValidPrizeCode,
  maskEmail,
  normalizeContestEmail,
  normalizePrizeCode,
  drawContestWinners,
  type ContestPhase,
  type ContestStatus,
  type ContestVillage,
  type PrizeKind,
  type PrizePlan,
} from '../../shared/domain/contest'
import { DEFAULT_BRAND } from '../../shared/domain/brand'
import { formatParisDate, parseParisTimestamp } from '../../shared/domain/dates'
import * as s from '../database/schema'
import { randomToken, sha256 } from '../utils/crypto'
import type { Database } from '../utils/db'
import { escapeHtml, type Mail, type MailContext } from '../utils/mailer'
import { subscribeEmail } from './subscribers'

export const participateSchema = z.object({
  email: z.string().trim().min(3, 'Veuillez saisir votre adresse e-mail.').max(254),
  firstName: z.string().trim().max(80).optional().nullable(),
  village: z.enum(CONTEST_VILLAGES, { message: 'Veuillez choisir votre village habituel.' }),
  source: z.string().trim().min(1).max(60).optional(),
  newsletterOptIn: z.boolean().optional().default(false),
  website: z.string().max(200).optional(),
})

export type ParticipateInput = z.infer<typeof participateSchema>

export const updateContestSchema = z.object({
  title: z.string().trim().min(3, 'Titre trop court').max(140).optional(),
  tagline: z.string().trim().min(3, 'Accroche trop courte').max(200).optional(),
  startsAt: z.string().trim().min(10).max(40).optional(),
  endsAt: z.string().trim().min(10).max(40).optional(),
  prizeValidUntil: z.string().trim().min(10).max(40).optional(),
  status: z.enum(CONTEST_STATUSES).optional(),
})

export type UpdateContestInput = z.infer<typeof updateContestSchema>

export const redeemCodeSchema = z.object({
  code: z.string().trim().min(4, 'Veuillez saisir un code de gain.').max(24),
})

export interface PublicContest {
  slug: string
  title: string
  tagline: string
  startsAt: string
  endsAt: string
  prizeValidUntil: string
  status: ContestStatus
  phase: ContestPhase
  allWin: boolean
  prizePlan: PrizePlan
  drawnAt: string | null
  villages: {
    slug: ContestVillage
    label: string
    location: string
  }[]
}

function toPublicContest(row: typeof s.contests.$inferSelect, now: Date): PublicContest {
  return {
    slug: row.slug,
    title: row.title,
    tagline: row.tagline,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    prizeValidUntil: row.prizeValidUntil,
    status: row.status,
    phase: getContestPhase(row, now),
    allWin: row.allWin,
    prizePlan: row.prizePlan ?? DEFAULT_PRIZE_PLAN,
    drawnAt: row.drawnAt,
    villages: CONTEST_VILLAGES.map(slug => ({
      slug,
      label: CONTEST_VILLAGE_LABELS[slug],
      location: CONTEST_VILLAGE_LOCATIONS[slug],
    })),
  }
}

function sanitizeSource(raw: string | undefined): string {
  if (!raw) return 'site'
  const clean = raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40)
  return clean || 'site'
}

/** Renvoie le jeu actif actuellement dans sa fenêtre d'ouverture, ou null hors fenêtre */
export async function getActiveContest(db: Database, now = new Date()): Promise<PublicContest | null> {
  const rows = await db.select().from(s.contests)
    .where(eq(s.contests.status, 'active'))
  rows.sort((a, b) => parseParisTimestamp(a.startsAt) - parseParisTimestamp(b.startsAt))

  for (const row of rows) {
    if (getContestPhase(row, now) === 'open') {
      return toPublicContest(row, now)
    }
  }
  return null
}

/** Détails publics d'un jeu par slug (hors brouillons) */
export async function getPublicContestBySlug(db: Database, slug: string, now = new Date()): Promise<PublicContest | null> {
  const [row] = await db.select().from(s.contests).where(eq(s.contests.slug, slug))
  if (!row || row.status === 'draft') return null
  return toPublicContest(row, now)
}

const RESEND_COOLDOWN_MS = 10 * 60 * 1000

export type ParticipateResult
  = | { ok: true, status: 'created' | 'resent' | 'already_confirmed' | 'cooldown' }
    | { ok: false, code: 'not_found' | 'not_open' | 'invalid' | 'plus_alias' | 'disposable' | 'mail_failed', message: string }

/** Enregistre ou renouvelle une participation, puis envoie l'e-mail de double opt-in */
export async function participateInContest(
  db: Database,
  slug: string,
  input: ParticipateInput,
  { mailer, origin }: MailContext,
  now = new Date(),
): Promise<ParticipateResult> {
  const [contest] = await db.select().from(s.contests).where(eq(s.contests.slug, slug))
  if (!contest || contest.status === 'draft') {
    return { ok: false, code: 'not_found', message: 'Ce jeu n’existe pas ou n’est pas disponible.' }
  }

  const phase = getContestPhase(contest, now)
  if (phase !== 'open') {
    const message = phase === 'upcoming'
      ? `Les participations ouvriront le ${formatParisDate(contest.startsAt)}.`
      : 'Les participations pour ce jeu sont closes.'
    return { ok: false, code: 'not_open', message }
  }

  const normalized = normalizeContestEmail(input.email)
  if (!normalized.ok) {
    return { ok: false, code: normalized.reason, message: normalized.message }
  }

  const [existing] = await db.select().from(s.contestEntries).where(
    and(
      eq(s.contestEntries.contestId, contest.id),
      eq(s.contestEntries.normalizedEmail, normalized.normalizedEmail),
    ),
  )
  if (existing?.confirmedAt) return { ok: true, status: 'already_confirmed' }
  if (existing && now.getTime() - Date.parse(existing.consentAt) < RESEND_COOLDOWN_MS) {
    return { ok: true, status: 'cooldown' }
  }

  const token = randomToken(24)
  const confirmTokenHash = await sha256(token)
  const entry = {
    email: normalized.email,
    firstName: input.firstName?.trim() || null,
    village: input.village,
    source: sanitizeSource(input.source),
    newsletterOptIn: Boolean(input.newsletterOptIn),
    consentVersion: CONTEST_CONSENT_VERSION,
    consentAt: now.toISOString(),
    confirmTokenHash,
  }

  if (existing) {
    await db.update(s.contestEntries).set(entry).where(eq(s.contestEntries.id, existing.id))
  }
  else {
    try {
      await db.insert(s.contestEntries).values({ ...entry, contestId: contest.id, normalizedEmail: normalized.normalizedEmail })
    }
    catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg.includes('UNIQUE') || msg.includes('SQLITE_CONSTRAINT')) return { ok: true, status: 'cooldown' }
      throw err
    }
  }

  const mail = confirmationEmail({
    to: entry.email,
    firstName: entry.firstName,
    contestTitle: contest.title,
    villageLabel: CONTEST_VILLAGE_LABELS[entry.village],
    confirmUrl: `${origin}/confirmer/${encodeURIComponent(token)}`,
    endsAt: contest.endsAt,
  })
  const sent = await mailer.send(mail).then(
    // En ligne, un e-mail resté dans la boîte en mémoire est perdu ; en local, il se lit dans la console
    ({ delivered }) => delivered || !process.env.VERCEL,
    (err) => {
      console.warn('[contests] Envoi de la confirmation échoué :', err)
      return false
    },
  )
  if (sent) return { ok: true, status: existing ? 'resent' : 'created' }

  // L'e-mail a pu partir : on garde son lien, et on antidate l'envoi pour permettre de réessayer aussitôt
  await db.update(s.contestEntries)
    .set({ consentAt: new Date(now.getTime() - RESEND_COOLDOWN_MS).toISOString() })
    .where(and(eq(s.contestEntries.confirmTokenHash, confirmTokenHash), isNull(s.contestEntries.confirmedAt)))
  return {
    ok: false,
    code: 'mail_failed',
    message: 'L’envoi de l’e-mail de confirmation est momentanément indisponible. Réessayez dans quelques minutes.',
  }
}

export type ConfirmPreviewResult
  = | { status: 'invalid' }
    | {
      status: 'pending' | 'already_confirmed'
      contest: {
        slug: string
        title: string
        endsAt: string
        prizeValidUntil: string
      }
      entry: {
        firstName: string | null
        village: ContestVillage
        villageLabel: string
        newsletterOptIn: boolean
        confirmedAt: string | null
      }
    }

/**
 * Lecture seule d'un jeton de confirmation (GET).
 * Ne valide jamais la participation pour protéger contre les scanners/antivirus (Safe Links, iMessage, Slack).
 */
export async function previewContestConfirmation(
  db: Database,
  rawToken: string,
): Promise<ConfirmPreviewResult> {
  const clean = rawToken.trim()
  if (!clean || clean.length < 16) return { status: 'invalid' }

  const tokenHash = await sha256(clean)
  const [row] = await db.select({
    entry: s.contestEntries,
    contest: s.contests,
  })
    .from(s.contestEntries)
    .innerJoin(s.contests, eq(s.contestEntries.contestId, s.contests.id))
    .where(eq(s.contestEntries.confirmTokenHash, tokenHash))

  if (!row) return { status: 'invalid' }

  return {
    status: row.entry.confirmedAt ? 'already_confirmed' : 'pending',
    contest: {
      slug: row.contest.slug,
      title: row.contest.title,
      endsAt: row.contest.endsAt,
      prizeValidUntil: row.contest.prizeValidUntil,
    },
    entry: {
      firstName: row.entry.firstName,
      village: row.entry.village,
      villageLabel: CONTEST_VILLAGE_LABELS[row.entry.village],
      newsletterOptIn: row.entry.newsletterOptIn,
      confirmedAt: row.entry.confirmedAt,
    },
  }
}

export type ConfirmResult
  = | { status: 'invalid' }
    | {
      status: 'confirmed' | 'already_confirmed'
      contest: {
        slug: string
        title: string
        endsAt: string
        prizeValidUntil: string
      }
      entry: {
        firstName: string | null
        village: ContestVillage
        villageLabel: string
        newsletterOptIn: boolean
        confirmedAt: string
      }
    }

/**
 * Confirme la participation via le jeton unique reçu par e-mail (POST explicite après clic humain).
 * RGPD : n'inscrit dans `newsletter_subscribers` QUE si l'UPDATE a modifié une ligne ET `newsletterOptIn === true`.
 */
export async function confirmContestParticipation(
  db: Database,
  rawToken: string,
  now = new Date(),
): Promise<ConfirmResult> {
  const clean = rawToken.trim()
  if (!clean || clean.length < 16) return { status: 'invalid' }

  const tokenHash = await sha256(clean)
  const [row] = await db.select({
    entry: s.contestEntries,
    contest: s.contests,
  })
    .from(s.contestEntries)
    .innerJoin(s.contests, eq(s.contestEntries.contestId, s.contests.id))
    .where(eq(s.contestEntries.confirmTokenHash, tokenHash))

  if (!row) return { status: 'invalid' }

  const confirmedAt = now.toISOString()
  const updated = await db.update(s.contestEntries)
    .set({ confirmedAt })
    .where(and(eq(s.contestEntries.id, row.entry.id), isNull(s.contestEntries.confirmedAt)))
    .returning({ id: s.contestEntries.id, confirmedAt: s.contestEntries.confirmedAt })

  if (updated.length === 0) {
    return {
      status: 'already_confirmed',
      contest: {
        slug: row.contest.slug,
        title: row.contest.title,
        endsAt: row.contest.endsAt,
        prizeValidUntil: row.contest.prizeValidUntil,
      },
      entry: {
        firstName: row.entry.firstName,
        village: row.entry.village,
        villageLabel: CONTEST_VILLAGE_LABELS[row.entry.village],
        newsletterOptIn: row.entry.newsletterOptIn,
        confirmedAt: row.entry.confirmedAt ?? confirmedAt,
      },
    }
  }

  if (row.entry.newsletterOptIn) {
    await subscribeEmail(db, {
      email: row.entry.email,
      preferredCity: row.entry.village,
      source: `jeu-${row.contest.slug}`,
    })
  }

  return {
    status: 'confirmed',
    contest: {
      slug: row.contest.slug,
      title: row.contest.title,
      endsAt: row.contest.endsAt,
      prizeValidUntil: row.contest.prizeValidUntil,
    },
    entry: {
      firstName: row.entry.firstName,
      village: row.entry.village,
      villageLabel: CONTEST_VILLAGE_LABELS[row.entry.village],
      newsletterOptIn: row.entry.newsletterOptIn,
      confirmedAt,
    },
  }
}

export interface PublicGain {
  status: 'valid' | 'redeemed' | 'expired'
  prizeCode: string
  prizeKind: PrizeKind
  prizeLabel: string
  village: ContestVillage
  villageLabel: string
  firstName: string | null
  maskedEmail: string
  contestSlug: string
  contestTitle: string
  prizeValidUntil: string
  redeemedAt: string | null
}

/** Renvoie les détails publics d'un code de gain (sans jamais exposer l'e-mail complet) */
export async function getPublicGainByCode(db: Database, rawCode: string, now = new Date()): Promise<PublicGain | null> {
  const code = normalizePrizeCode(rawCode)
  if (!isValidPrizeCode(code)) return null

  const [row] = await db.select({
    entry: s.contestEntries,
    contest: s.contests,
  })
    .from(s.contestEntries)
    .innerJoin(s.contests, eq(s.contestEntries.contestId, s.contests.id))
    .where(eq(s.contestEntries.prizeCode, code))

  if (!row || !row.entry.prizeKind || !row.entry.prizeLabel || !row.entry.prizeCode) return null

  const expired = now.getTime() > parseParisTimestamp(row.contest.prizeValidUntil)
  const status: PublicGain['status'] = row.entry.redeemedAt
    ? 'redeemed'
    : expired
      ? 'expired'
      : 'valid'

  return {
    status,
    prizeCode: row.entry.prizeCode,
    prizeKind: row.entry.prizeKind,
    prizeLabel: row.entry.prizeLabel,
    village: row.entry.village,
    villageLabel: CONTEST_VILLAGE_LABELS[row.entry.village],
    firstName: row.entry.firstName,
    maskedEmail: maskEmail(row.entry.email),
    contestSlug: row.contest.slug,
    contestTitle: row.contest.title,
    prizeValidUntil: row.contest.prizeValidUntil,
    redeemedAt: row.entry.redeemedAt,
  }
}

// ─── Administration ───────────────────────────────────────────────────────

export interface VillageStats {
  village: ContestVillage
  label: string
  total: number
  confirmed: number
  newsletterOptIn: number
  winners: number
  redeemed: number
}

export interface AdminContestSummary {
  id: string
  slug: string
  title: string
  tagline: string
  startsAt: string
  endsAt: string
  prizeValidUntil: string
  status: ContestStatus
  phase: ContestPhase
  allWin: boolean
  prizePlan: PrizePlan
  drawnAt: string | null
  createdAt: string
  stats: {
    total: number
    confirmed: number
    pending: number
    newsletterOptIn: number
    winners: number
    redeemed: number
    byVillage: VillageStats[]
  }
}

export async function listAdminContests(db: Database, now = new Date()): Promise<AdminContestSummary[]> {
  const allContests = await db.select().from(s.contests).orderBy(desc(s.contests.createdAt))
  const allEntries = await db.select().from(s.contestEntries)

  const entriesByContest = new Map<string, (typeof s.contestEntries.$inferSelect)[]>()
  for (const entry of allEntries) {
    const list = entriesByContest.get(entry.contestId) ?? []
    list.push(entry)
    entriesByContest.set(entry.contestId, list)
  }

  return allContests.map((contest) => {
    const entries = entriesByContest.get(contest.id) ?? []
    const byVillageMap = new Map<ContestVillage, VillageStats>(
      CONTEST_VILLAGES.map(v => [v, {
        village: v,
        label: CONTEST_VILLAGE_LABELS[v],
        total: 0,
        confirmed: 0,
        newsletterOptIn: 0,
        winners: 0,
        redeemed: 0,
      }]),
    )

    let total = 0
    let confirmed = 0
    let newsletterOptIn = 0
    let winners = 0
    let redeemed = 0

    for (const e of entries) {
      total++
      const bucket = byVillageMap.get(e.village)
      if (bucket) bucket.total++

      if (e.confirmedAt) {
        confirmed++
        if (bucket) bucket.confirmed++
        if (e.newsletterOptIn) {
          newsletterOptIn++
          if (bucket) bucket.newsletterOptIn++
        }
      }
      if (e.prizeCode) {
        winners++
        if (bucket) bucket.winners++
      }
      if (e.redeemedAt) {
        redeemed++
        if (bucket) bucket.redeemed++
      }
    }

    return {
      id: contest.id,
      slug: contest.slug,
      title: contest.title,
      tagline: contest.tagline,
      startsAt: contest.startsAt,
      endsAt: contest.endsAt,
      prizeValidUntil: contest.prizeValidUntil,
      status: contest.status,
      phase: getContestPhase(contest, now),
      allWin: contest.allWin,
      prizePlan: contest.prizePlan ?? DEFAULT_PRIZE_PLAN,
      drawnAt: contest.drawnAt,
      createdAt: contest.createdAt,
      stats: {
        total,
        confirmed,
        pending: total - confirmed,
        newsletterOptIn,
        winners,
        redeemed,
        byVillage: CONTEST_VILLAGES.map(v => byVillageMap.get(v)!),
      },
    }
  })
}

export async function updateAdminContest(db: Database, slug: string, input: UpdateContestInput) {
  const [existing] = await db.select().from(s.contests).where(eq(s.contests.slug, slug))
  if (!existing) return null

  const startsAt = input.startsAt ?? existing.startsAt
  const endsAt = input.endsAt ?? existing.endsAt
  const prizeValidUntil = input.prizeValidUntil ?? existing.prizeValidUntil

  // Condition niée : une date illisible (NaN) est refusée aussi
  if (!(parseParisTimestamp(startsAt) < parseParisTimestamp(endsAt))) {
    throw new Error('La date de fin doit être postérieure à la date de début.')
  }

  const [updated] = await db.update(s.contests).set({
    title: input.title ?? existing.title,
    tagline: input.tagline ?? existing.tagline,
    startsAt,
    endsAt,
    prizeValidUntil,
    status: input.status ?? existing.status,
  }).where(eq(s.contests.id, existing.id)).returning()

  return updated ?? null
}

interface DrawnWinner {
  entryId: string
  email: string
  firstName: string | null
  village: ContestVillage
  villageLabel: string
  prizeKind: PrizeKind
  prizeLabel: string
  prizeCode: string
}

export type DrawExecutionResult
  = | { ok: true, alreadyDrawn: boolean, drawnAt: string | null, winnersCount: number, emailsSent: number, emailsFailed: number }
    | { ok: false, error: 'not_ended', message: string, phase: ContestPhase }

/**
 * Exécute le tirage officiel d'un jeu (atomique, idempotent si déjà tiré, bloqué avant clôture),
 * puis écrit à chaque gagnant. Un envoi en échec est compté sans arrêter les autres.
 */
export async function drawAdminContest(
  db: Database,
  slug: string,
  { mailer, origin }: MailContext,
  now = new Date(),
): Promise<DrawExecutionResult | null> {
  const [contest] = await db.select().from(s.contests).where(eq(s.contests.slug, slug))
  if (!contest) return null

  const alreadyDrawn = async (drawnAt: string | null): Promise<DrawExecutionResult> => {
    const winners = await db.select({ id: s.contestEntries.id }).from(s.contestEntries).where(
      and(eq(s.contestEntries.contestId, contest.id), isNotNull(s.contestEntries.prizeCode)),
    )
    return { ok: true, alreadyDrawn: true, drawnAt, winnersCount: winners.length, emailsSent: 0, emailsFailed: 0 }
  }

  if (contest.status === 'drawn' || contest.drawnAt) {
    return alreadyDrawn(contest.drawnAt)
  }

  const phase = getContestPhase(contest, now)
  if (phase !== 'ended') {
    return {
      ok: false,
      error: 'not_ended',
      phase,
      message: `Le tirage ne peut être lancé qu’après la clôture des participations (${formatParisDate(contest.endsAt)}).`,
    }
  }

  const drawnAt = now.toISOString()

  const txResult = await db.transaction(async (tx) => {
    // Verrou atomique : un seul tirage concurrent peut passer `drawn_at IS NULL`
    const [locked] = await tx.update(s.contests).set({
      status: 'drawn',
      drawnAt,
    }).where(and(eq(s.contests.id, contest.id), isNull(s.contests.drawnAt))).returning()

    if (!locked) {
      return { locked: null as typeof s.contests.$inferSelect | null, winners: [] as DrawnWinner[] }
    }

    const confirmedEntries = await tx.select().from(s.contestEntries).where(
      and(eq(s.contestEntries.contestId, contest.id), isNotNull(s.contestEntries.confirmedAt)),
    )

    const assignments = drawContestWinners(
      confirmedEntries.map(e => ({ id: e.id, village: e.village })),
      contest.prizePlan ?? DEFAULT_PRIZE_PLAN,
      contest.allWin,
    )

    const existingCodesRows = await tx.select({ code: s.contestEntries.prizeCode })
      .from(s.contestEntries)
      .where(isNotNull(s.contestEntries.prizeCode))
    const usedCodes = new Set(existingCodesRows.map(r => r.code).filter((c): c is string => Boolean(c)))

    const entryById = new Map(confirmedEntries.map(e => [e.id, e]))
    const winners: DrawnWinner[] = assignments.map((a) => {
      let code = generatePrizeCode()
      while (usedCodes.has(code)) {
        code = generatePrizeCode()
      }
      usedCodes.add(code)
      const entry = entryById.get(a.entryId)!
      return {
        entryId: a.entryId,
        email: entry.email,
        firstName: entry.firstName,
        village: a.village,
        villageLabel: CONTEST_VILLAGE_LABELS[a.village],
        prizeKind: a.prizeKind,
        prizeLabel: a.prizeLabel,
        prizeCode: code,
      }
    })

    for (const w of winners) {
      await tx.update(s.contestEntries).set({
        prizeKind: w.prizeKind,
        prizeLabel: w.prizeLabel,
        prizeCode: w.prizeCode,
      }).where(eq(s.contestEntries.id, w.entryId))
    }

    return { locked, winners }
  })

  if (!txResult.locked) {
    const [latest] = await db.select().from(s.contests).where(eq(s.contests.id, contest.id))
    return alreadyDrawn((latest ?? contest).drawnAt)
  }

  let emailsSent = 0
  for (const winner of txResult.winners) {
    try {
      const { delivered } = await mailer.send(winnerEmail({
        to: winner.email,
        firstName: winner.firstName,
        contestTitle: contest.title,
        villageLabel: winner.villageLabel,
        prizeLabel: winner.prizeLabel,
        prizeCode: winner.prizeCode,
        gainUrl: `${origin}/gain/${encodeURIComponent(winner.prizeCode)}`,
        prizeValidUntil: contest.prizeValidUntil,
      }))
      if (delivered) emailsSent++
    }
    catch (err) {
      console.warn(`[contests] Échec d'envoi du gain à ${winner.email} :`, err)
    }
  }

  const winnersCount = txResult.winners.length
  return { ok: true, alreadyDrawn: false, drawnAt, winnersCount, emailsSent, emailsFailed: winnersCount - emailsSent }
}

export interface AdminVerifyResult {
  found: boolean
  code: string
  status?: 'valid' | 'redeemed' | 'expired'
  entry?: {
    id: string
    email: string
    firstName: string | null
    village: ContestVillage
    villageLabel: string
    prizeKind: PrizeKind
    prizeLabel: string
    prizeCode: string
    redeemedAt: string | null
    redeemedBy: string | null
    contestSlug: string
    contestTitle: string
    prizeValidUntil: string
  }
}

export async function verifyPrizeCode(db: Database, rawCode: string, now = new Date()): Promise<AdminVerifyResult> {
  const code = normalizePrizeCode(rawCode)
  if (!isValidPrizeCode(code)) {
    return { found: false, code }
  }

  const [row] = await db.select({
    entry: s.contestEntries,
    contest: s.contests,
  })
    .from(s.contestEntries)
    .innerJoin(s.contests, eq(s.contestEntries.contestId, s.contests.id))
    .where(eq(s.contestEntries.prizeCode, code))

  if (!row || !row.entry.prizeKind || !row.entry.prizeLabel || !row.entry.prizeCode) {
    return { found: false, code }
  }

  const expired = now.getTime() > parseParisTimestamp(row.contest.prizeValidUntil)
  const status: 'valid' | 'redeemed' | 'expired' = row.entry.redeemedAt
    ? 'redeemed'
    : expired
      ? 'expired'
      : 'valid'

  return {
    found: true,
    code,
    status,
    entry: {
      id: row.entry.id,
      email: row.entry.email,
      firstName: row.entry.firstName,
      village: row.entry.village,
      villageLabel: CONTEST_VILLAGE_LABELS[row.entry.village],
      prizeKind: row.entry.prizeKind,
      prizeLabel: row.entry.prizeLabel,
      prizeCode: row.entry.prizeCode,
      redeemedAt: row.entry.redeemedAt,
      redeemedBy: row.entry.redeemedBy,
      contestSlug: row.contest.slug,
      contestTitle: row.contest.title,
      prizeValidUntil: row.contest.prizeValidUntil,
    },
  }
}

export type RedeemResult
  = | { ok: true, entry: NonNullable<AdminVerifyResult['entry']> }
    | { ok: false, reason: 'not_found' | 'already_redeemed' | 'expired', message: string, entry?: AdminVerifyResult['entry'] }

/** Valide la remise d'un lot au camion (usage unique garanti en base) */
export async function redeemPrizeCode(
  db: Database,
  rawCode: string,
  actorLabel: string,
  now = new Date(),
): Promise<RedeemResult> {
  const check = await verifyPrizeCode(db, rawCode, now)
  if (!check.found || !check.entry) {
    return { ok: false, reason: 'not_found', message: 'Code introuvable. Vérifiez la saisie (format XXXX-XXXX).' }
  }
  if (check.status === 'redeemed') {
    return { ok: false, reason: 'already_redeemed', message: 'Ce code a déjà été utilisé.', entry: check.entry }
  }
  if (check.status === 'expired') {
    return { ok: false, reason: 'expired', message: 'La date limite de retrait de ce lot est dépassée.', entry: check.entry }
  }

  const redeemedAt = now.toISOString()
  const updated = await db.update(s.contestEntries).set({
    redeemedAt,
    redeemedBy: actorLabel,
  }).where(and(eq(s.contestEntries.id, check.entry.id), isNull(s.contestEntries.redeemedAt))).returning()

  if (!updated.length) {
    return { ok: false, reason: 'already_redeemed', message: 'Ce code vient déjà d’être validé.', entry: check.entry }
  }

  return {
    ok: true,
    entry: {
      ...check.entry,
      redeemedAt,
      redeemedBy: actorLabel,
    },
  }
}

function csvCell(value: string | number | boolean | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value)
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  return `"${safe.replace(/"/g, '""')}"`
}

export async function exportContestCsv(db: Database, slug: string): Promise<string | null> {
  const [contest] = await db.select().from(s.contests).where(eq(s.contests.slug, slug))
  if (!contest) return null

  const entries = await db.select().from(s.contestEntries)
    .where(eq(s.contestEntries.contestId, contest.id))
    .orderBy(asc(s.contestEntries.createdAt))

  const header = [
    'email',
    'first_name',
    'village',
    'source',
    'newsletter_opt_in',
    'consent_version',
    'consent_at',
    'confirmed_at',
    'prize_kind',
    'prize_label',
    'prize_code',
    'redeemed_at',
    'redeemed_by',
    'created_at',
  ].join(',')

  const lines = entries.map(e => [
    csvCell(e.email),
    csvCell(e.firstName),
    csvCell(e.village),
    csvCell(e.source),
    csvCell(e.newsletterOptIn ? 'oui' : 'non'),
    csvCell(e.consentVersion),
    csvCell(e.consentAt),
    csvCell(e.confirmedAt),
    csvCell(e.prizeKind),
    csvCell(e.prizeLabel),
    csvCell(e.prizeCode),
    csvCell(e.redeemedAt),
    csvCell(e.redeemedBy),
    csvCell(e.createdAt),
  ].join(','))

  return [header, ...lines].join('\n')
}

// ─── Modèles d'e-mails (conformes Google & droit FR) ──────────────────────

function confirmationEmail(params: {
  to: string
  firstName: string | null
  contestTitle: string
  villageLabel: string
  confirmUrl: string
  endsAt: string
}): Mail {
  const greeting = params.firstName ? `Bonjour ${params.firstName},` : 'Bonjour,'
  const endDate = formatParisDate(params.endsAt)
  const subject = `Confirmez votre participation · ${params.contestTitle} · ${DEFAULT_BRAND.name}`

  const text = [
    greeting,
    '',
    `Merci pour votre participation à « ${params.contestTitle} » (gratuit, sans obligation d'achat) pour l'emplacement de ${params.villageLabel}.`,
    '',
    'Pour valider définitivement votre participation, cliquez sur ce lien :',
    params.confirmUrl,
    '',
    `Clôture des participations le ${endDate} (heure de Paris).`,
    '',
    'À très vite devant le four à bois !',
    `L’équipe ${DEFAULT_BRAND.name}`,
  ].join('\n')

  const html = [
    '<div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;color:#1c1917;line-height:1.55;">',
    `<p>${escapeHtml(greeting)}</p>`,
    `<p>Merci pour votre participation à <strong>${escapeHtml(params.contestTitle)}</strong> (gratuit, sans obligation d’achat) pour l’emplacement de <strong>${escapeHtml(params.villageLabel)}</strong>.</p>`,
    '<p>Pour valider définitivement votre participation, ouvrez cette page et cliquez sur le bouton de confirmation :</p>',
    `<p style="margin:24px 0;"><a href="${escapeHtml(params.confirmUrl)}" style="display:inline-block;background:#803920;color:#fcf7ee;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:999px;">Confirmer ma participation</a></p>`,
    `<p style="font-size:13px;color:#57534e;">Clôture des participations le ${escapeHtml(endDate)} (heure de Paris). Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur : <a href="${escapeHtml(params.confirmUrl)}">${escapeHtml(params.confirmUrl)}</a></p>`,
    `<p>À très vite devant le four à bois !<br>L’équipe ${escapeHtml(DEFAULT_BRAND.name)}</p>`,
    '</div>',
  ].join('')

  return { to: params.to, subject, text, html }
}

function winnerEmail(params: {
  to: string
  firstName: string | null
  contestTitle: string
  villageLabel: string
  prizeLabel: string
  prizeCode: string
  gainUrl: string
  prizeValidUntil: string
}): Mail {
  const greeting = params.firstName ? `Bonjour ${params.firstName},` : 'Bonjour,'
  const validUntil = formatParisDate(params.prizeValidUntil)
  const subject = `Votre cadeau ${DEFAULT_BRAND.name} · ${params.contestTitle}`

  const text = [
    greeting,
    '',
    `Le tirage de « ${params.contestTitle} » (gratuit, sans obligation d'achat) a eu lieu !`,
    '',
    `Votre lot pour ${params.villageLabel} : ${params.prizeLabel}`,
    `Votre code personnel : ${params.prizeCode}`,
    '',
    `Présentez votre page de gain en direct au camion avant le ${validUntil} :`,
    params.gainUrl,
    '',
    'Attention : ce code est à usage unique. Une horloge en direct s’affiche sur votre page de gain (les captures d’écran ne sont pas acceptées).',
    '',
    'À très vite devant le four à bois !',
    `L’équipe ${DEFAULT_BRAND.name}`,
  ].join('\n')

  const html = [
    '<div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;color:#1c1917;line-height:1.55;">',
    `<p>${escapeHtml(greeting)}</p>`,
    `<p>Le tirage de <strong>${escapeHtml(params.contestTitle)}</strong> (gratuit, sans obligation d’achat) a eu lieu !</p>`,
    '<div style="background:#fcf7ee;border:1px solid #d6ccbb;border-radius:12px;padding:18px;margin:20px 0;">',
    `<p style="margin:0 0 6px;font-size:13px;color:#62492b;text-transform:uppercase;letter-spacing:0.08em;">Votre cadeau · ${escapeHtml(params.villageLabel)}</p>`,
    `<p style="margin:0 0 10px;font-size:18px;font-weight:700;color:#0e1011;">${escapeHtml(params.prizeLabel)}</p>`,
    `<p style="margin:0;font-size:15px;">Code personnel : <strong style="font-family:monospace;font-size:18px;letter-spacing:0.12em;">${escapeHtml(params.prizeCode)}</strong></p>`,
    '</div>',
    `<p style="margin:24px 0;"><a href="${escapeHtml(params.gainUrl)}" style="display:inline-block;background:#803920;color:#fcf7ee;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:999px;">Afficher ma carte de gain</a></p>`,
    `<p style="font-size:13px;color:#57534e;">Valable au camion jusqu’au <strong>${escapeHtml(validUntil)}</strong> (usage unique, présentation de la page en direct — captures d’écran non acceptées).</p>`,
    `<p>À très vite devant le four à bois !<br>L’équipe ${escapeHtml(DEFAULT_BRAND.name)}</p>`,
    '</div>',
  ].join('')

  return { to: params.to, subject, text, html }
}
