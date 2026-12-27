import type { Locale } from '~~/shared/domain/constants'
import { weekdayName } from '~~/shared/domain/dates'
import { closureTitle, openingDayLabel } from '~~/shared/domain/schedule'

/** Fermeture, prochaine ouverture et semaine type de l'instantané, avec leurs libellés dans la langue courante */
export function useSchedule() {
  const { data } = useSite()
  const { locale: current } = useI18n()
  const { hour, tr } = useLocalized()
  const locale = computed(() => current.value as Locale)

  const closure = computed(() => {
    const site = data.value
    if (!site?.closure) return null
    return {
      ...site.closure,
      title: closureTitle(site.closure.endsOn, site.tonight.today.date, locale.value),
      note: site.closure.note && tr(site.closure, 'note'),
    }
  })

  /** Ce soir s'il reste du service, sinon le prochain jour ouvert */
  const nextOpening = computed(() => {
    const site = data.value
    if (!site?.nextOpening) return null
    const next = site.nextOpening
    const label = openingDayLabel(next.date, site.tonight.today.date, { fullDate: Boolean(site.closure), locale: locale.value })
    return {
      ...next,
      label,
      /** Au milieu d'une phrase : l'anglais garde la majuscule des jours et des mois */
      labelInSentence: locale.value === 'en' ? label : label.toLowerCase(),
      dayName: weekdayName(next.weekday, locale.value),
      // Une réponse gardée par une ancienne version du service worker n'a pas `opensAt`
      openingLabel: hour(next.opensAt) || next.openingLabel,
    }
  })

  /** Jours ouverts de la semaine type (saison active, indépendante des vacances et exceptions) */
  const regularDays = computed(() => (data.value?.typicalWeek.days ?? []).map(day => ({
    ...day,
    dayName: weekdayName(day.weekday, locale.value),
    openingLabel: hour(day.opensAt),
  })))

  return { closure, nextOpening, regularDays }
}
