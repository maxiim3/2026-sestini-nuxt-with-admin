import { readFile } from 'node:fs/promises'
import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import { beforeEach, describe, expect, it } from 'vitest'
import { runMigrations } from '../../server/database/migrate'
import * as schema from '../../server/database/schema'
import { seedDatabase } from '../../server/database/seed'
import {
  buildConfirmationEmail,
  buildWinnerEmail,
  confirmContestParticipation,
  drawAdminContest,
  exportContestCsv,
  getActiveContest,
  getPublicGainByCode,
  listAdminContests,
  participateInContest,
  previewContestConfirmation,
  redeemPrizeCode,
  updateAdminContest,
  verifyPrizeCode,
} from '../../server/services/contests'
import { listSubscribers } from '../../server/services/subscribers'
import { GOOGLE_REVIEW_URL } from '../../shared/domain/constants'
import {
  CONTEST_VILLAGES,
  DEFAULT_PRIZE_PLAN,
  drawContestWinners,
  generatePrizeCode,
  getContestPhase,
  isContestFeatureEnabled,
  isContestRoutePath,
  isValidPrizeCode,
  maskEmail,
  normalizeContestEmail,
  normalizePrizeCode,
  PRIZE_CODE_ALPHABET,
  PRIZE_LABELS,
} from '../../shared/domain/contest'

async function freshDb(seedDefaultContest = false) {
  const client = createClient({ url: ':memory:' })
  await runMigrations(client, name => readFile(new URL(`../../server/database/migrations/${name}`, import.meta.url), 'utf8'))
  const db = drizzle(client, { schema })
  await seedDatabase(db, { seedDefaultContest })
  return db
}

describe('domaine pur — Grand Jeu de Noël', () => {
  describe('anti-fraude e-mail (normalizeContestEmail)', () => {
    it('normalise casse et espaces, et conserve les points hors Gmail', () => {
      const res = normalizeContestEmail('  Jean.Dupont@Orange.FR  ')
      expect(res).toEqual({
        ok: true,
        email: 'jean.dupont@orange.fr',
        normalizedEmail: 'jean.dupont@orange.fr',
      })
    })

    it('normalise les points et googlemail.com vers gmail.com', () => {
      const a = normalizeContestEmail('M.Dupont.34@gmail.com')
      const b = normalizeContestEmail('mdupont34@googlemail.com')
      expect(a.ok && b.ok).toBe(true)
      if (!a.ok || !b.ok) throw new Error('expected ok')
      expect(a.normalizedEmail).toBe('mdupont34@gmail.com')
      expect(b.normalizedEmail).toBe('mdupont34@gmail.com')
      expect(a.email).toBe('m.dupont.34@gmail.com')
    })

    it('refuse les alias contenant un signe « + »', () => {
      const res = normalizeContestEmail('camille+noel@gmail.com')
      expect(res.ok).toBe(false)
      if (res.ok) throw new Error('expected rejection')
      expect(res.reason).toBe('plus_alias')
    })

    it('refuse les domaines jetables courants et leurs sous-domaines', () => {
      for (const bad of ['test@yopmail.com', 'a@mailinator.com', 'x@sub.guerrillamail.com', 'z@temp-mail.org']) {
        const res = normalizeContestEmail(bad)
        expect(res.ok).toBe(false)
        if (res.ok) throw new Error(`expected disposable rejection for ${bad}`)
        expect(res.reason).toBe('disposable')
      }
    })

    it('refuse les adresses invalides', () => {
      for (const bad of ['', 'pas-un-email', 'a@b', 'a@.fr', 'a..@gmail.com']) {
        const res = normalizeContestEmail(bad)
        expect(res.ok).toBe(false)
      }
    })
  })

  describe('génération et validation de codes gains (XXXX-XXXX)', () => {
    it('génère des codes au format XXXX-XXXX sans caractères ambigus (0, 1, I, O)', () => {
      const allowed = new Set(PRIZE_CODE_ALPHABET.split(''))
      const seen = new Set<string>()
      for (let i = 0; i < 500; i++) {
        const code = generatePrizeCode()
        expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/)
        expect(code).not.toMatch(/[01IO]/)
        expect(isValidPrizeCode(code)).toBe(true)
        for (const ch of code.replace('-', '')) {
          expect(allowed.has(ch)).toBe(true)
        }
        seen.add(code)
      }
      expect(seen.size).toBeGreaterThan(490)
    })

    it('normalise une saisie sans tiret ou en minuscules', () => {
      expect(normalizePrizeCode('abcd2345')).toBe('ABCD-2345')
      expect(normalizePrizeCode('  ab-cd 2345 ')).toBe('ABCD-2345')
      expect(isValidPrizeCode('ab0d2345')).toBe(false) // 0 interdit
    })
  })

  describe('tirage 100 % gagnant par village (drawContestWinners)', () => {
    it('attribue exactement 1×3 pizzas, 1×1 pizza et le reste en tampons dans chaque village, sans doublon ni alcool', () => {
      const candidates = [
        ...Array.from({ length: 8 }, (_, i) => ({ id: `p-${i}`, village: 'pignan' as const })),
        ...Array.from({ length: 5 }, (_, i) => ({ id: `v-${i}`, village: 'vic-la-gardiole' as const })),
        ...Array.from({ length: 2 }, (_, i) => ({ id: `m-${i}`, village: 'villeneuve-les-maguelone' as const })),
        // Doublon volontaire sur le même ID
        { id: 'p-0', village: 'pignan' as const },
      ]

      const assignments = drawContestWinners(candidates, DEFAULT_PRIZE_PLAN, true)
      expect(assignments).toHaveLength(15)

      const uniqueIds = new Set(assignments.map(a => a.entryId))
      expect(uniqueIds.size).toBe(15)

      for (const village of CONTEST_VILLAGES) {
        const list = assignments.filter(a => a.village === village)
        const expectedCount = village === 'pignan' ? 8 : village === 'vic-la-gardiole' ? 5 : 2
        expect(list).toHaveLength(expectedCount)
        expect(list.filter(a => a.prizeKind === 'pizzas3')).toHaveLength(1)
        expect(list.filter(a => a.prizeKind === 'pizza1')).toHaveLength(1)
        expect(list.filter(a => a.prizeKind === 'stamp1')).toHaveLength(expectedCount - 2)
      }

      // Zéro alcool dans les lots (Loi Évin)
      for (const a of assignments) {
        expect(a.prizeLabel.toLowerCase()).not.toMatch(/vin|bi[eè]re|champagne|alcool|prosecco/)
      }
    })

    it('gère proprement un village avec 0 ou 1 participant', () => {
      const assignments = drawContestWinners([{ id: 'solo', village: 'pignan' }], DEFAULT_PRIZE_PLAN, true)
      expect(assignments).toEqual([{
        entryId: 'solo',
        village: 'pignan',
        prizeKind: 'pizzas3',
        prizeLabel: PRIZE_LABELS.pizzas3,
      }])
    })
  })

  describe('phases temporelles en heure de Paris (getContestPhase)', () => {
    const noel = {
      status: 'active' as const,
      startsAt: '2026-12-02T00:00:00+01:00',
      endsAt: '2026-12-20T23:59:59+01:00',
      drawnAt: null,
    }

    it('bascule exactement à minuit heure de Paris (UTC+1 en décembre)', () => {
      // 1 déc. 23:59:59 Paris = 1 déc. 22:59:59 UTC → upcoming
      expect(getContestPhase(noel, new Date('2026-12-01T22:59:59Z'))).toBe('upcoming')
      // 2 déc. 00:00:00 Paris = 1 déc. 23:00:00 UTC → open
      expect(getContestPhase(noel, new Date('2026-12-01T23:00:00Z'))).toBe('open')
      // 20 déc. 23:59:59 Paris = 20 déc. 22:59:59 UTC → open
      expect(getContestPhase(noel, new Date('2026-12-20T22:59:59Z'))).toBe('open')
      // 21 déc. 00:00:00 Paris = 20 déc. 23:00:00 UTC → ended
      expect(getContestPhase(noel, new Date('2026-12-20T23:00:00Z'))).toBe('ended')
    })

    it('respecte les statuts draft, drawn et closed', () => {
      const inside = new Date('2026-12-10T18:00:00+01:00')
      expect(getContestPhase({ ...noel, status: 'draft' }, inside)).toBe('upcoming')
      expect(getContestPhase({ ...noel, status: 'drawn', drawnAt: '2026-12-21T09:00:00Z' }, inside)).toBe('drawn')
      expect(getContestPhase({ ...noel, status: 'closed' }, inside)).toBe('closed')
    })
  })

  describe('conformité e-mails & masquage', () => {
    it('ne mentionne jamais le mot « tombola » et ne lie aucun lien avis Google aux e-mails de jeu/lot', () => {
      const confirmMail = buildConfirmationEmail({
        to: 'client@example.com',
        firstName: 'Camille',
        contestTitle: 'Le grand jeu de Noël',
        villageLabel: 'Pignan',
        confirmUrl: 'https://www.sestini-pizza.fr/confirmer/abc',
        endsAt: '2026-12-20T23:59:59+01:00',
      })
      const winnerMail = buildWinnerEmail({
        to: 'client@example.com',
        firstName: 'Camille',
        contestTitle: 'Le grand jeu de Noël',
        villageLabel: 'Pignan',
        prizeLabel: PRIZE_LABELS.pizza1,
        prizeCode: 'ABCD-2345',
        gainUrl: 'https://www.sestini-pizza.fr/gain/ABCD-2345',
        prizeValidUntil: '2027-01-31T23:59:59+01:00',
      })

      for (const mail of [confirmMail, winnerMail]) {
        const combined = `${mail.subject} ${mail.text} ${mail.html}`.toLowerCase()
        expect(combined).not.toContain('tombola')
        expect(combined).toContain('sans obligation')
        expect(mail.text).not.toContain(GOOGLE_REVIEW_URL)
        expect(mail.html).not.toContain(GOOGLE_REVIEW_URL)
      }
    })

    it('masque correctement les adresses e-mail pour l’affichage public', () => {
      expect(maskEmail('camille@example.com')).toBe('c***e@example.com')
      expect(maskEmail('ab@example.com')).toBe('a***@example.com')
    })
  })
})

describe('désactivation par feature flag (contest = false)', () => {
  const DURING_CONTEST = new Date('2026-12-10T18:30:00+01:00')

  it('évalue le flag contest à false par défaut et true uniquement sur les valeurs activées', () => {
    for (const disabled of [undefined, null, false, 'false', '0', 0, '', 'no', 'off']) {
      expect(isContestFeatureEnabled(disabled)).toBe(false)
    }
    for (const enabled of [true, 'true', 'TRUE', ' true ', '1', 1]) {
      expect(isContestFeatureEnabled(enabled)).toBe(true)
    }
  })

  it('identifie uniquement les routes publiques et admin du jeu concours (casse et préfixes locale inclus)', () => {
    for (const blocked of [
      '/jeu/noel-2026',
      '/jeu/noel-2026?source=site',
      '/jeu/',
      '/JEU/noel-2026',
      '/reglement-jeu/noel-2026',
      '/Reglement-Jeu/noel-2026',
      '/confirmer/token-test',
      '/Confirmer/Token-Test',
      '/gain/ABCD-2345',
      '/GAIN/ABCD-2345',
      '/atelier/jeux',
      '/atelier/jeux/',
      '/Atelier/Jeux',
      '/en/jeu/noel-2026',
      '/es/reglement-jeu/noel-2026',
      '/it/confirmer/token-test',
      '/EN/GAIN/ABCD-2345',
      '/it/atelier/jeux',
    ]) {
      expect(isContestRoutePath(blocked)).toBe(true)
    }

    for (const allowed of [
      '/',
      '/en',
      '/la-carte',
      '/en/la-carte',
      '/es/nous-trouver',
      '/nous-trouver',
      '/atelier',
      '/atelier/carte',
      '/jeux-concours-autre',
      '/confirmation',
    ]) {
      expect(isContestRoutePath(allowed)).toBe(false)
    }
  })

  it('ne crée ni ne recrée noel-2026 lors du seed quand la feature est désactivée', async () => {
    const db = await freshDb(false)

    expect(await getActiveContest(db, DURING_CONTEST)).toBeNull()
    expect(await listAdminContests(db, DURING_CONTEST)).toHaveLength(0)

    // Un 2e appel sur base déjà initialisée ne doit pas non plus réinjecter DEFAULT_NOEL_CONTEST
    const seededAgain = await seedDatabase(db)
    expect(seededAgain).toBe(false)
    expect(await getActiveContest(db, DURING_CONTEST)).toBeNull()
    expect(await listAdminContests(db, DURING_CONTEST)).toHaveLength(0)

    // La réactivation explicite via seedDefaultContest: true fonctionne toujours
    await seedDatabase(db, { seedDefaultContest: true })
    const active = await getActiveContest(db, DURING_CONTEST)
    expect(active?.slug).toBe('noel-2026')
  })
})

describe('parcours complet en base — RGPD, tirage et remise au camion', () => {
  let db: Awaited<ReturnType<typeof freshDb>>
  const DURING_CONTEST = new Date('2026-12-10T18:30:00+01:00')
  const BEFORE_CONTEST = new Date('2026-11-28T18:00:00+01:00')
  const DRAW_DAY = new Date('2026-12-21T10:00:00+01:00')
  const REDEEM_DAY = new Date('2027-01-10T19:00:00+01:00')
  const AFTER_EXPIRY = new Date('2027-02-02T19:00:00+01:00')

  beforeEach(async () => {
    db = await freshDb(true)
  })

  it('initialise noel-2026 via le seed et ne l’active publiquement que dans sa fenêtre de dates', async () => {
    expect(await getActiveContest(db, BEFORE_CONTEST)).toBeNull()
    const active = await getActiveContest(db, DURING_CONTEST)
    expect(active?.slug).toBe('noel-2026')
    expect(active?.phase).toBe('open')
  })

  it('refuse une fin illisible ou antérieure au début, et lit 24:00 comme la fin du jour', async () => {
    for (const endsAt of ['2026-12-20T25:00', '2026-02-31T18:00', '2026-12-02T00:00:00+01:00'])
      await expect(updateAdminContest(db, 'noel-2026', { endsAt }), endsAt).rejects.toThrow('postérieure')
    await expect(updateAdminContest(db, 'noel-2026', { startsAt: '2026-02-31T18:00' })).rejects.toThrow('postérieure')

    await updateAdminContest(db, 'noel-2026', { endsAt: '2026-12-20T24:00' })
    expect(await getActiveContest(db, new Date('2026-12-20T23:59:59+01:00'))).not.toBeNull()
    expect(await getActiveContest(db, new Date('2026-12-21T00:00:01+01:00'))).toBeNull()
  })

  it('choisit le jeu ouvert en premier, même si les décalages horaires diffèrent', async () => {
    const [noel] = await db.select().from(schema.contests)
    // 1er décembre 23:30 UTC = 2 décembre 00:30 à Paris, donc après noel-2026
    await db.insert(schema.contests).values({ ...noel!, id: 'autre', slug: 'autre', startsAt: '2026-12-01T23:30:00.000Z' })
    expect((await getActiveContest(db, DURING_CONTEST))?.slug).toBe('noel-2026')
  })

  it('dissocie strictement le consentement newsletter de la participation au jeu (CNIL/RGPD)', async () => {
    // 1. Participant SANS opt-in newsletter (décoché par défaut)
    const p1 = await participateInContest(db, 'noel-2026', {
      email: 'sans.news@example.com',
      firstName: 'Léo',
      village: 'pignan',
      newsletterOptIn: false,
      source: 'camion',
    }, DURING_CONTEST)
    expect(p1.ok && p1.status === 'created').toBe(true)
    if (!p1.ok || p1.status !== 'created') throw new Error('expected created')

    const c1 = await confirmContestParticipation(db, p1.confirmToken, DURING_CONTEST)
    expect(c1.status).toBe('confirmed')

    // Aucun abonné newsletter créé !
    expect(await listSubscribers(db)).toHaveLength(0)

    // 2. Participant AVEC opt-in newsletter explicite
    const p2 = await participateInContest(db, 'noel-2026', {
      email: 'avec.news@example.com',
      firstName: 'Claire',
      village: 'vic-la-gardiole',
      newsletterOptIn: true,
      source: 'boite',
    }, DURING_CONTEST)
    expect(p2.ok && p2.status === 'created').toBe(true)
    if (!p2.ok || p2.status !== 'created') throw new Error('expected created')

    // Aperçu GET lecture seule : ne confirme PAS et n'abonne PAS
    const preview = await previewContestConfirmation(db, p2.confirmToken)
    expect(preview.status).toBe('pending')
    expect(await listSubscribers(db)).toHaveLength(0)

    const c2 = await confirmContestParticipation(db, p2.confirmToken, DURING_CONTEST)
    expect(c2.status).toBe('confirmed')

    // 2e POST sur le même jeton : already_confirmed sans ré-abonner en double
    const c2Again = await confirmContestParticipation(db, p2.confirmToken, DURING_CONTEST)
    expect(c2Again.status).toBe('already_confirmed')

    const subs = await listSubscribers(db)
    expect(subs).toHaveLength(1)
    expect(subs[0]).toMatchObject({
      email: 'avec.news@example.com',
      preferredCity: 'vic-la-gardiole',
      source: 'jeu-noel-2026',
      status: 'active',
    })
  })

  it('empêche une double participation Gmail tous villages confondus, exécute un tirage idempotent et valide une remise à usage unique', async () => {
    const p1 = await participateInContest(db, 'noel-2026', {
      email: 'j.dupont@gmail.com',
      firstName: 'Jean',
      village: 'pignan',
      newsletterOptIn: false,
    }, DURING_CONTEST)
    if (!p1.ok || p1.status !== 'created') throw new Error('expected created')
    await confirmContestParticipation(db, p1.confirmToken, DURING_CONTEST)

    // Tentative de 2e participation sur un autre village avec variante googlemail sans points
    const dup = await participateInContest(db, 'noel-2026', {
      email: 'jdupont@googlemail.com',
      village: 'vic-la-gardiole',
      newsletterOptIn: false,
    }, DURING_CONTEST)
    expect(dup.ok && dup.status === 'already_confirmed').toBe(true)

    // Participant non confirmé : ne doit pas participer au tirage
    await participateInContest(db, 'noel-2026', {
      email: 'non.confirme@example.com',
      village: 'pignan',
      newsletterOptIn: false,
    }, DURING_CONTEST)

    // 2 autres participants confirmés sur Pignan (total = 3 confirmés sur Pignan)
    for (const [email, firstName] of [['p2@example.com', 'Ana'], ['p3@example.com', '=Inject']]) {
      const r = await participateInContest(db, 'noel-2026', {
        email,
        firstName,
        village: 'pignan',
        newsletterOptIn: false,
      }, DURING_CONTEST)
      if (!r.ok || r.status !== 'created') throw new Error('expected created')
      await confirmContestParticipation(db, r.confirmToken, DURING_CONTEST)
    }

    // Cooldown anti-bombardement (renvoi < 10 min ignoré)
    const cooldownRes = await participateInContest(db, 'noel-2026', {
      email: 'non.confirme@example.com',
      village: 'pignan',
      newsletterOptIn: false,
    }, new Date(DURING_CONTEST.getTime() + 60_000))
    expect(cooldownRes.ok && cooldownRes.status === 'cooldown').toBe(true)

    // Garde de phase : impossible de tirer tant que le jeu est ouvert
    const earlyDraw = await drawAdminContest(db, 'noel-2026', DURING_CONTEST)
    expect(earlyDraw).not.toBeNull()
    expect(earlyDraw!.ok).toBe(false)

    // Tirage officiel après clôture
    const firstDraw = await drawAdminContest(db, 'noel-2026', DRAW_DAY)
    expect(firstDraw).not.toBeNull()
    expect(firstDraw!.ok).toBe(true)
    if (!firstDraw || !firstDraw.ok) throw new Error('expected draw ok')
    expect(firstDraw.alreadyDrawn).toBe(false)
    expect(firstDraw.winners).toHaveLength(3)
    expect(firstDraw.winners.map(w => w.prizeKind).sort()).toEqual(['pizza1', 'pizzas3', 'stamp1'])

    // Idempotence : un 2e appel renvoie les mêmes gagnants/codes
    const secondDraw = await drawAdminContest(db, 'noel-2026', DRAW_DAY)
    expect(secondDraw && secondDraw.ok && secondDraw.alreadyDrawn).toBe(true)
    if (!secondDraw || !secondDraw.ok) throw new Error('expected second draw ok')
    expect(secondDraw.winners.map(w => w.prizeCode).sort())
      .toEqual(firstDraw.winners.map(w => w.prizeCode).sort())

    // Page gain publique : masque l'e-mail
    const winner = firstDraw!.winners[0]!
    const publicGain = await getPublicGainByCode(db, winner.prizeCode, REDEEM_DAY)
    expect(publicGain).not.toBeNull()
    expect(publicGain!.status).toBe('valid')
    expect(publicGain!.maskedEmail).not.toBe(winner.email)
    expect(publicGain!.maskedEmail).toContain('***')

    // Vérification & remise au camion (usage unique)
    const verified = await verifyPrizeCode(db, winner.prizeCode.replace('-', '').toLowerCase(), REDEEM_DAY)
    expect(verified.found).toBe(true)
    expect(verified.status).toBe('valid')

    const redeemed = await redeemPrizeCode(db, winner.prizeCode, 'Jérémy', REDEEM_DAY)
    expect(redeemed.ok).toBe(true)

    const doubleRedeem = await redeemPrizeCode(db, winner.prizeCode, 'Jérémy', REDEEM_DAY)
    expect(doubleRedeem.ok).toBe(false)
    if (doubleRedeem.ok) throw new Error('expected rejection')
    expect(doubleRedeem.reason).toBe('already_redeemed')

    // Après expiration, un autre lot non retiré est marqué expiré
    const otherWinner = firstDraw!.winners[1]!
    const expiredRedeem = await redeemPrizeCode(db, otherWinner.prizeCode, 'Jérémy', AFTER_EXPIRY)
    expect(expiredRedeem.ok).toBe(false)
    if (expiredRedeem.ok) throw new Error('expected expired')
    expect(expiredRedeem.reason).toBe('expired')

    // Stats admin & CSV sécurisé contre l'injection de formules
    const adminList = await listAdminContests(db, REDEEM_DAY)
    expect(adminList[0]!.stats).toMatchObject({
      total: 4,
      confirmed: 3,
      pending: 1,
      winners: 3,
      redeemed: 1,
    })

    const csv = await exportContestCsv(db, 'noel-2026')
    expect(csv).not.toBeNull()
    expect(csv!).toContain('"\'=Inject"')
    expect(csv!).toContain(winner.prizeCode)
  })
})
