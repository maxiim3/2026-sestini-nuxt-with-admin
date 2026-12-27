<script setup lang="ts">
import {
  CONTEST_STATUSES,
  normalizePrizeCode,
  type ContestPhase,
  type ContestStatus,
  type ContestVillage,
  type PrizePlan,
} from '~~/shared/domain/contest'
import { isoToParisInput, parisInputToIso } from '~~/shared/domain/dates'

definePageMeta({ layout: 'admin', middleware: 'admin', i18n: false })
useHead({ title: 'Jeux · Atelier' })

interface VillageStat {
  village: ContestVillage
  label: string
  total: number
  confirmed: number
  newsletterOptIn: number
  winners: number
  redeemed: number
}

interface AdminContest {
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
    byVillage: VillageStat[]
  }
}

interface VerifyPayload {
  found: boolean
  code: string
  status?: 'valid' | 'redeemed' | 'expired'
  entry?: {
    id: string
    email: string
    firstName: string | null
    village: ContestVillage
    villageLabel: string
    prizeKind: string
    prizeLabel: string
    prizeCode: string
    redeemedAt: string | null
    redeemedBy: string | null
    contestSlug: string
    contestTitle: string
    prizeValidUntil: string
  }
}

const toast = useToast()

const { data: contests, status, refresh } = await useFetch<AdminContest[]>('/api/admin/contests', {
  key: 'admin-contests',
})

const PHASE_BADGE: Record<ContestPhase, { label: string, color: 'info' | 'success' | 'warning' | 'neutral' }> = {
  upcoming: { label: 'À venir', color: 'info' },
  open: { label: 'Ouvert', color: 'success' },
  ended: { label: 'Clôturé (prêt pour tirage)', color: 'warning' },
  drawn: { label: 'Tirage effectué', color: 'success' },
  closed: { label: 'Fermé', color: 'neutral' },
}

const STATUS_ITEMS = CONTEST_STATUSES.map(s => ({
  value: s,
  label: s === 'draft'
    ? 'Brouillon (masqué)'
    : s === 'active'
      ? 'Actif (ouvert selon les dates)'
      : s === 'drawn'
        ? 'Tiré'
        : 'Fermé',
}))

// ─── Vérificateur de code caisse (au camion) ───
const codeInput = ref('')
const verifying = ref(false)
const redeeming = ref(false)
const verifyResult = ref<VerifyPayload | null>(null)
const verifyError = ref('')

async function checkCode() {
  const clean = normalizePrizeCode(codeInput.value)
  if (!clean) return
  codeInput.value = clean
  verifying.value = true
  verifyError.value = ''
  verifyResult.value = null
  try {
    verifyResult.value = await $fetch<VerifyPayload>('/api/admin/contests/verify', {
      query: { code: clean },
    })
  }
  catch (err) {
    const e = err as { data?: { statusMessage?: string }, statusMessage?: string }
    verifyError.value = e.data?.statusMessage ?? e.statusMessage ?? 'Vérification impossible.'
  }
  finally {
    verifying.value = false
  }
}

async function redeemCurrentCode() {
  if (!verifyResult.value?.entry || redeeming.value) return
  redeeming.value = true
  try {
    const res = await $fetch<{ ok: true, entry: NonNullable<VerifyPayload['entry']> }>('/api/admin/contests/redeem', {
      method: 'POST',
      body: { code: verifyResult.value.entry.prizeCode },
    })
    verifyResult.value = {
      found: true,
      code: res.entry.prizeCode,
      status: 'redeemed',
      entry: res.entry,
    }
    toast.add({
      title: 'Remise validée',
      description: `${res.entry.prizeLabel} (${res.entry.prizeCode})`,
      color: 'success',
      icon: 'i-lucide-check',
    })
    await refresh()
  }
  catch (err) {
    const e = err as { data?: { statusMessage?: string }, statusMessage?: string }
    toast.add({
      title: 'Validation impossible',
      description: e.data?.statusMessage ?? e.statusMessage ?? 'Erreur lors de la remise.',
      color: 'error',
      icon: 'i-lucide-triangle-alert',
    })
  }
  finally {
    redeeming.value = false
  }
}

// ─── Tirage officiel ───
const contestToDraw = ref<AdminContest | null>(null)
const drawing = ref(false)
const drawModalOpen = computed({
  get: () => Boolean(contestToDraw.value),
  set: (v) => {
    if (!v) contestToDraw.value = null
  },
})

async function runDraw() {
  const c = contestToDraw.value
  if (!c || drawing.value) return
  drawing.value = true
  try {
    const res = await $fetch<{
      alreadyDrawn: boolean
      winnersCount: number
      emailsSent: number
      emailsFailed: number
    }>(`/api/admin/contests/${encodeURIComponent(c.slug)}/draw`, {
      method: 'POST',
    })
    toast.add({
      title: res.alreadyDrawn ? 'Tirage déjà effectué' : 'Tirage officiel effectué !',
      description: `${res.winnersCount} gagnant(s) attribué(s), ${res.emailsSent} e-mail(s) envoyé(s)${res.emailsFailed ? ` (${res.emailsFailed} échec(s))` : ''}.`,
      color: 'success',
      icon: 'i-lucide-sparkles',
    })
    contestToDraw.value = null
    await refresh()
  }
  catch (err) {
    const e = err as { data?: { statusMessage?: string }, statusMessage?: string }
    toast.add({
      title: 'Échec du tirage',
      description: e.data?.statusMessage ?? e.statusMessage ?? 'Impossible de lancer le tirage.',
      color: 'error',
      icon: 'i-lucide-triangle-alert',
    })
  }
  finally {
    drawing.value = false
  }
}

// ─── Édition d'un jeu ───
const editOpen = ref(false)
const savingEdit = ref(false)
const editForm = ref({
  slug: '',
  title: '',
  tagline: '',
  startsAt: '',
  endsAt: '',
  prizeValidUntil: '',
  status: 'active' as ContestStatus,
})
const editPanelOpen = useUnsavedForm(editOpen, () => editForm.value)

function openEdit(c: AdminContest) {
  editForm.value = {
    slug: c.slug,
    title: c.title,
    tagline: c.tagline,
    startsAt: isoToParisInput(c.startsAt),
    endsAt: isoToParisInput(c.endsAt),
    prizeValidUntil: isoToParisInput(c.prizeValidUntil),
    status: c.status,
  }
  editOpen.value = true
}

async function saveEdit() {
  if (!editForm.value.slug || savingEdit.value) return
  savingEdit.value = true
  try {
    await $fetch(`/api/admin/contests/${encodeURIComponent(editForm.value.slug)}`, {
      method: 'PATCH',
      body: {
        title: editForm.value.title.trim(),
        tagline: editForm.value.tagline.trim(),
        startsAt: parisInputToIso(editForm.value.startsAt) ?? undefined,
        endsAt: parisInputToIso(editForm.value.endsAt) ?? undefined,
        prizeValidUntil: parisInputToIso(editForm.value.prizeValidUntil) ?? undefined,
        status: editForm.value.status,
      },
    })
    toast.add({
      title: 'Jeu mis à jour',
      description: editForm.value.title,
      color: 'success',
      icon: 'i-lucide-check',
    })
    editOpen.value = false
    await refresh()
  }
  catch (err) {
    const e = err as { data?: { statusMessage?: string }, statusMessage?: string }
    toast.add({
      title: 'Enregistrement impossible',
      description: e.data?.statusMessage ?? e.statusMessage ?? 'Vérifiez les dates saisies.',
      color: 'error',
      icon: 'i-lucide-triangle-alert',
    })
  }
  finally {
    savingEdit.value = false
  }
}
</script>

<template>
  <AdminPage
    title="Jeux concours"
    description="Suivi des participations par village, tirage 100 % gagnant, vérification des codes au camion et export CSV."
  >
    <!-- Vérificateur de code caisse (prioritaire pour Jérémy au camion) -->
    <UCard>
      <template #header>
        <div class="flex items-center gap-2">
          <UIcon
            name="i-lucide-scan-barcode"
            class="size-5 text-amber-700"
          />
          <div>
            <h2 class="font-semibold text-stone-900">
              Vérifier un code au camion
            </h2>
            <p class="text-xs text-stone-500">
              Saisissez le code affiché sur le téléphone du client (horloge en direct requise) pour valider la remise à usage unique.
            </p>
          </div>
        </div>
      </template>

      <form
        class="flex flex-col gap-2 sm:flex-row"
        @submit.prevent="checkCode"
      >
        <UInput
          v-model="codeInput"
          placeholder="XXXX-XXXX"
          size="lg"
          class="flex-1 font-mono uppercase tracking-widest"
          aria-label="Code de gain"
        />
        <UButton
          type="submit"
          size="lg"
          icon="i-lucide-search"
          label="Vérifier"
          :loading="verifying"
        />
      </form>

      <p
        v-if="verifyError"
        class="mt-3 text-sm font-medium text-red-700"
      >
        {{ verifyError }}
      </p>

      <div
        v-if="verifyResult"
        class="mt-4 rounded-xl border p-4"
        :class="!verifyResult.found
          ? 'border-red-200 bg-red-50'
          : verifyResult.status === 'valid'
            ? 'border-emerald-200 bg-emerald-50'
            : 'border-amber-200 bg-amber-50'"
      >
        <div
          v-if="!verifyResult.found || !verifyResult.entry"
          class="flex items-center gap-2 text-sm font-medium text-red-900"
        >
          <UIcon
            name="i-lucide-circle-x"
            class="size-5 shrink-0"
          />
          <span>Code « {{ verifyResult.code }} » introuvable.</span>
        </div>

        <div
          v-else
          class="flex flex-wrap items-center justify-between gap-4"
        >
          <div class="space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <UBadge
                :color="verifyResult.status === 'valid' ? 'success' : verifyResult.status === 'redeemed' ? 'neutral' : 'error'"
                variant="solid"
                :label="verifyResult.status === 'valid' ? 'Code valide' : verifyResult.status === 'redeemed' ? 'Déjà remis' : 'Expiré'"
              />
              <span class="font-mono text-sm font-bold tracking-wider text-stone-900">
                {{ verifyResult.entry.prizeCode }}
              </span>
              <span class="text-xs text-stone-600">
                · {{ verifyResult.entry.villageLabel }}
              </span>
            </div>
            <p class="text-base font-semibold text-stone-900">
              {{ verifyResult.entry.prizeLabel }}
            </p>
            <p class="text-xs text-stone-600">
              {{ verifyResult.entry.firstName ? `${verifyResult.entry.firstName} · ` : '' }}{{ verifyResult.entry.email }}
              · Valable jusqu’au {{ dateTimeFr(verifyResult.entry.prizeValidUntil) }}
            </p>
            <p
              v-if="verifyResult.entry.redeemedAt"
              class="text-xs font-medium text-stone-700"
            >
              Remis le {{ dateTimeFr(verifyResult.entry.redeemedAt) }}
              <template v-if="verifyResult.entry.redeemedBy">
                par {{ verifyResult.entry.redeemedBy }}
              </template>.
            </p>
          </div>

          <UButton
            v-if="verifyResult.status === 'valid'"
            color="success"
            size="lg"
            icon="i-lucide-check-circle"
            label="Valider la remise"
            :loading="redeeming"
            @click="redeemCurrentCode"
          />
        </div>
      </div>
    </UCard>

    <!-- Liste des jeux -->
    <div
      v-if="status === 'pending'"
      class="space-y-4"
    >
      <USkeleton class="h-56" />
    </div>

    <div
      v-else-if="!contests?.length"
      class="rounded-xl border border-dashed border-stone-300 p-10 text-center text-stone-500"
    >
      Aucun jeu configuré.
    </div>

    <div
      v-else
      class="space-y-6"
    >
      <UCard
        v-for="c in contests"
        :key="c.id"
      >
        <template #header>
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="text-lg font-semibold text-stone-900">
                  {{ c.title }}
                </h2>
                <UBadge
                  :color="PHASE_BADGE[c.phase].color"
                  variant="subtle"
                  :label="PHASE_BADGE[c.phase].label"
                />
                <UBadge
                  color="neutral"
                  variant="outline"
                  :label="c.slug"
                />
              </div>
              <p class="text-sm text-stone-600">
                {{ c.tagline }}
              </p>
              <p class="text-xs text-stone-500">
                Ouvert du {{ dateTimeFr(c.startsAt) }} au {{ dateTimeFr(c.endsAt) }} · Retrait jusqu’au {{ dateTimeFr(c.prizeValidUntil) }}
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <UButton
                :to="`/jeu/${c.slug}`"
                target="_blank"
                size="sm"
                color="neutral"
                variant="outline"
                icon="i-lucide-external-link"
                label="Page publique"
              />
              <UButton
                size="sm"
                color="neutral"
                variant="outline"
                icon="i-lucide-pencil"
                label="Modifier"
                @click="openEdit(c)"
              />
              <UButton
                :to="`/api/admin/contests/${c.slug}/export`"
                external
                size="sm"
                color="neutral"
                variant="outline"
                icon="i-lucide-download"
                label="Exporter CSV"
              />
              <UButton
                size="sm"
                color="primary"
                icon="i-lucide-sparkles"
                :label="c.drawnAt ? 'Tirage effectué' : (c.phase === 'ended' ? 'Lancer le tirage' : 'Tirage après clôture')"
                :disabled="Boolean(c.drawnAt) || c.phase !== 'ended' || c.stats.confirmed === 0"
                @click="contestToDraw = c"
              />
            </div>
          </div>
        </template>

        <!-- Compteurs globaux -->
        <div class="grid gap-3 sm:grid-cols-4">
          <div class="rounded-lg border border-stone-200 bg-stone-50 p-3">
            <p class="text-xs font-medium uppercase tracking-wider text-stone-500">
              Participations
            </p>
            <p class="mt-1 text-2xl font-semibold text-stone-900">
              {{ c.stats.total }}
            </p>
            <p class="text-xs text-stone-500">
              dont {{ c.stats.pending }} en attente e-mail
            </p>
          </div>
          <div class="rounded-lg border border-stone-200 bg-stone-50 p-3">
            <p class="text-xs font-medium uppercase tracking-wider text-stone-500">
              Confirmées
            </p>
            <p class="mt-1 text-2xl font-semibold text-emerald-700">
              {{ c.stats.confirmed }}
            </p>
            <p class="text-xs text-stone-500">
              éligibles au tirage
            </p>
          </div>
          <div class="rounded-lg border border-stone-200 bg-stone-50 p-3">
            <p class="text-xs font-medium uppercase tracking-wider text-stone-500">
              Opt-in newsletter
            </p>
            <p class="mt-1 text-2xl font-semibold text-amber-700">
              {{ c.stats.newsletterOptIn }}
            </p>
            <p class="text-xs text-stone-500">
              consentement explicite
            </p>
          </div>
          <div class="rounded-lg border border-stone-200 bg-stone-50 p-3">
            <p class="text-xs font-medium uppercase tracking-wider text-stone-500">
              Lots retirés
            </p>
            <p class="mt-1 text-2xl font-semibold text-stone-900">
              {{ c.stats.redeemed }} / {{ c.stats.winners }}
            </p>
            <p class="text-xs text-stone-500">
              validés au camion
            </p>
          </div>
        </div>

        <!-- Détail par village -->
        <div class="mt-5 overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead>
              <tr class="border-b border-stone-200 text-xs uppercase tracking-wider text-stone-500">
                <th class="py-2 pr-4">
                  Village
                </th>
                <th class="px-3 py-2 text-right">
                  Total
                </th>
                <th class="px-3 py-2 text-right">
                  Confirmés
                </th>
                <th class="px-3 py-2 text-right">
                  Opt-in newsletter
                </th>
                <th class="px-3 py-2 text-right">
                  Gagnants
                </th>
                <th class="py-2 pl-3 text-right">
                  Retirés
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-stone-100">
              <tr
                v-for="v in c.stats.byVillage"
                :key="v.village"
              >
                <td class="py-2.5 pr-4 font-medium text-stone-900">
                  {{ v.label }}
                </td>
                <td class="px-3 py-2.5 text-right tabular-nums text-stone-700">
                  {{ v.total }}
                </td>
                <td class="px-3 py-2.5 text-right font-medium tabular-nums text-emerald-700">
                  {{ v.confirmed }}
                </td>
                <td class="px-3 py-2.5 text-right tabular-nums text-stone-700">
                  {{ v.newsletterOptIn }}
                </td>
                <td class="px-3 py-2.5 text-right tabular-nums text-stone-700">
                  {{ v.winners }}
                </td>
                <td class="py-2.5 pl-3 text-right tabular-nums text-stone-700">
                  {{ v.redeemed }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </UCard>
    </div>

    <!-- Modale de confirmation de tirage -->
    <AdminConfirm
      v-model:open="drawModalOpen"
      title="Lancer le tirage officiel ?"
      :description="contestToDraw ? `Le tirage va attribuer les lots par village aux ${contestToDraw.stats.confirmed} participant(s) confirmé(s) de « ${contestToDraw.title} », générer les codes uniques XXXX-XXXX et envoyer les e-mails de gain. Cette action est irréversible.` : ''"
      confirm-label="Lancer le tirage et envoyer les gains"
      color="primary"
      :loading="drawing"
      @confirm="runDraw"
    />

    <!-- Panneau d'édition -->
    <USlideover
      v-model:open="editPanelOpen"
      title="Modifier le jeu concours"
      description="Ajustez le titre, les dates (heure de Paris) ou le statut."
    >
      <template #body>
        <div class="space-y-4">
          <UFormField
            label="Titre"
            required
          >
            <UInput
              v-model="editForm.title"
              class="w-full"
            />
          </UFormField>
          <UFormField
            label="Accroche"
            required
          >
            <UInput
              v-model="editForm.tagline"
              class="w-full"
            />
          </UFormField>
          <UFormField label="Statut">
            <USelect
              v-model="editForm.status"
              :items="STATUS_ITEMS"
              class="w-full"
            />
          </UFormField>
          <UFormField
            label="Ouverture des participations (Paris)"
            required
          >
            <UInput
              v-model="editForm.startsAt"
              type="datetime-local"
              class="w-full"
            />
          </UFormField>
          <UFormField
            label="Clôture des participations (Paris)"
            required
          >
            <UInput
              v-model="editForm.endsAt"
              type="datetime-local"
              class="w-full"
            />
          </UFormField>
          <UFormField
            label="Date limite de retrait des lots (Paris)"
            required
          >
            <UInput
              v-model="editForm.prizeValidUntil"
              type="datetime-local"
              class="w-full"
            />
          </UFormField>
        </div>
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="outline"
            label="Annuler"
            @click="editOpen = false"
          />
          <UButton
            color="primary"
            label="Enregistrer"
            :loading="savingEdit"
            @click="saveEdit"
          />
        </div>
      </template>
    </USlideover>
  </AdminPage>
</template>
