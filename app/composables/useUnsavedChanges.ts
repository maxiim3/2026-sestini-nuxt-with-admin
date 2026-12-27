/** Saisies en cours dans les écrans affichés, interrogées seulement au moment de quitter ; `false` : départ déjà accepté */
const sources = new Map<() => boolean, boolean>()
const hasUnsaved = () => [...sources].some(([isDirty, guarded]) => guarded && isDirty())
const guardSources = (guarded: boolean) => sources.forEach((_, isDirty) => sources.set(isDirty, guarded))

/** Question unique, affichée par la mise en page admin */
const asking = ref(false)
let answer: (leave: boolean) => void = () => {}
function ask() {
  // Une nouvelle demande remplace celle restée sans réponse
  answer(false)
  asking.value = true
  return new Promise<boolean>(resolve => answer = resolve)
}

/** Déclare une saisie que quitter la page ferait perdre : la mise en page admin demande alors confirmation */
export function useUnsavedChanges(isDirty: () => boolean) {
  sources.set(isDirty, true)
  onScopeDispose(() => sources.delete(isDirty))
}

/**
 * Même garde pour un formulaire en panneau : modifié s'il diffère de ce qu'il contenait à l'ouverture.
 * Le `v-model:open` du panneau reçoit la valeur rendue, qui pose la question avant de fermer ;
 * après un enregistrement, fermer directement par `open`.
 */
export function useUnsavedForm(open: Ref<boolean>, form: () => unknown) {
  let initial = ''
  // Après les watchers qui préremplissent le formulaire
  watch(open, (isOpen) => {
    if (isOpen) initial = JSON.stringify(form())
  }, { flush: 'post' })
  const isDirty = () => open.value && JSON.stringify(form()) !== initial
  useUnsavedChanges(isDirty)

  return computed({
    get: () => open.value,
    set: async (isOpen) => {
      if (isOpen || !isDirty() || await ask()) open.value = isOpen
    },
  })
}

/** Garde unique de l'atelier, posée par sa mise en page : changement de page, fermeture d'onglet, déconnexion */
export function useLeaveGuard() {
  const router = useRouter()

  async function confirmLeave() {
    if (hasUnsaved()) return ask()
    asking.value = false
    return true
  }
  function leave() {
    answer(true)
    asking.value = false
  }
  watch(asking, open => open || answer(false))

  const removeGuard = router.beforeEach(async (to, from) => {
    if (to.path === from.path) return true
    if (!await confirmLeave()) return false
    // Plus d'alerte pour la page quittée pendant que la suivante charge
    guardSources(false)
    return true
  })
  onScopeDispose(removeGuard)
  // Départ en échec : la page reste affichée, sa saisie est de nouveau protégée
  onScopeDispose(router.onError(() => guardSources(true)))
  // « Précédent » répété pendant la question : le routeur annule la première demande en avançant d'un cran dans l'historique
  onScopeDispose(router.afterEach((to, from, failure) => {
    // Départ accepté puis annulé en restant sur la page : sa saisie est de nouveau protégée
    if (to.path === from.path) guardSources(true)
    const { history } = router.options
    if (!failure && history.location !== to.fullPath) history.replace(to.fullPath)
  }))

  const onUnload = (event: BeforeUnloadEvent) => {
    if (hasUnsaved()) event.preventDefault()
  }
  window.addEventListener('beforeunload', onUnload)
  onScopeDispose(() => window.removeEventListener('beforeunload', onUnload))

  return { asking, leave, confirmLeave, removeGuard }
}
