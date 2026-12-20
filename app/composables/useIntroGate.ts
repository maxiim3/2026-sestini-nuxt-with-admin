import { INTRO_SESSION_KEY } from '~~/shared/domain/intro'

function readSessionFlag(): boolean {
  if (!import.meta.client) return false
  try {
    return window.sessionStorage.getItem(INTRO_SESSION_KEY) === '1'
  }
  catch {
    return false
  }
}

function writeSessionFlag(): void {
  if (!import.meta.client) return
  try {
    window.sessionStorage.setItem(INTRO_SESSION_KEY, '1')
  }
  catch {
    // sessionStorage indisponible
  }
}

/**
 * Gate partagé entre IntroRebrand et WelcomeModal :
 * si l'animation d'intro s'est jouée sur cette visite (useState + sessionStorage),
 * le bandeau automatique de WelcomeModal ne s'affiche pas.
 */
export function useIntroGate() {
  const introPlayedThisVisit = useState<boolean>('mich:intro:played', () => false)
  const introActive = useState<boolean>('mich:intro:active', () => false)

  function hasPlayedIntroThisVisit(): boolean {
    if (introPlayedThisVisit.value) return true
    if (readSessionFlag()) {
      introPlayedThisVisit.value = true
      return true
    }
    return false
  }

  function markIntroPlayed(): void {
    introPlayedThisVisit.value = true
    writeSessionFlag()
  }

  function setIntroActive(active: boolean): void {
    introActive.value = active
  }

  return {
    introPlayedThisVisit,
    introActive,
    hasPlayedIntroThisVisit,
    markIntroPlayed,
    setIntroActive,
  }
}
