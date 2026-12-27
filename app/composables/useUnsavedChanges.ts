/** Saisies en cours dans les écrans affichés ; interrogées seulement au moment de quitter */
const sources = new Set<() => boolean>()

/** Déclare une saisie que quitter la page ferait perdre : la mise en page admin demande alors confirmation */
export function useUnsavedChanges(isDirty: () => boolean) {
  sources.add(isDirty)
  onScopeDispose(() => sources.delete(isDirty))
}

/** Même garde pour un formulaire en panneau : modifié s'il diffère de ce qu'il contenait à l'ouverture */
export function useUnsavedForm(open: Ref<boolean>, form: () => unknown) {
  let initial = ''
  // Après les watchers qui préremplissent le formulaire
  watch(open, (isOpen) => {
    if (isOpen) initial = JSON.stringify(form())
  }, { flush: 'post' })
  useUnsavedChanges(() => open.value && JSON.stringify(form()) !== initial)
}

/** Garde unique de l'atelier, posée par sa mise en page : changement de page, fermeture d'onglet, déconnexion */
export function useLeaveGuard() {
  const asking = ref(false)
  let answer: (leave: boolean) => void = () => {}
  const hasUnsaved = () => [...sources].some(isDirty => isDirty())

  async function confirmLeave() {
    // Une nouvelle demande remplace celle restée sans réponse
    answer(false)
    if (!hasUnsaved()) return true
    asking.value = true
    return new Promise<boolean>(resolve => answer = resolve)
  }
  function leave() {
    answer(true)
    asking.value = false
  }
  watch(asking, open => open || answer(false))

  const removeGuard = useRouter().beforeEach((to, from) => to.path === from.path || confirmLeave())
  onScopeDispose(removeGuard)
  const onUnload = (event: BeforeUnloadEvent) => {
    if (hasUnsaved()) event.preventDefault()
  }
  window.addEventListener('beforeunload', onUnload)
  onScopeDispose(() => window.removeEventListener('beforeunload', onUnload))

  return { asking, leave, confirmLeave, removeGuard }
}
