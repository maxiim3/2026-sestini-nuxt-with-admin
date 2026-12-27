/** Adresse d'un bouton saisi ou configuré : traduite si la page existe dans la langue courante, sinon inchangée */
export function useLocalizedHref() {
  const localePath = useLocalePath()
  return (href: string) => (href.startsWith('/') && localePath(href)) || href
}
