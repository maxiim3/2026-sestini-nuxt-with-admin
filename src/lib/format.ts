export function mapsUrl(place: { lat: number, lng: number }): string {
  return `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`
}

export function directionsUrl(place: { lat: number, lng: number }): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`
}

export function osmEmbedUrl(place: { lat: number, lng: number }, zoom = 0.006): string {
  const bbox = [place.lng - zoom, place.lat - zoom / 1.6, place.lng + zoom, place.lat + zoom / 1.6].join(',')
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${place.lat},${place.lng}`
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }

/** Markdown minimal et sûr : paragraphes, retours à la ligne, **gras**, *italique*. */
export function richText(source: string): string {
  const escaped = source.replace(/[&<>"']/g, c => ESCAPES[c]!)
  return escaped
    .split(/\n{2,}/)
    .map(block => block
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/\n/g, '<br>'))
    .map(block => `<p>${block}</p>`)
    .join('')
}

/** Retourne les paragraphes bruts sans syntaxe markdown (bandeau/modale). */
export function plainParagraphs(source: string): string[] {
  return source
    .split(/\n\s*\n/)
    .map(p => p.replace(/\*\*|__|\*|_/g, '').trim())
    .filter(Boolean)
}
