import { DEFAULT_BRAND } from '../../../shared/domain/brand'
import { unsubscribeByToken } from '../../services/subscribers'

function htmlPage(title: string, message: string) {
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title} — ${DEFAULT_BRAND.name}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #faf5ec; color: #14110f; margin: 0; padding: 2rem 1rem; display: grid; place-items: center; min-height: 100dvh; }
    main { max-width: 30rem; background: #fff; border: 1px solid #e6dccb; border-radius: 1rem; padding: 2rem; text-align: center; }
    h1 { font-size: 1.35rem; margin: 0 0 0.75rem; }
    p { line-height: 1.6; color: #4d453d; margin: 0 0 1.5rem; }
    a { display: inline-block; background: #c84323; color: #fff; text-decoration: none; font-weight: 600; padding: 0.7rem 1.25rem; border-radius: 999px; }
  </style>
</head>
<body>
  <main>
    <h1>${title}</h1>
    <p>${message}</p>
    <a href="/">Retour au site</a>
  </main>
</body>
</html>`
}

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const token = typeof query.token === 'string' ? query.token : ''
  const db = await readyDb()
  const ok = await unsubscribeByToken(db, token)

  setResponseHeader(event, 'Content-Type', 'text/html; charset=utf-8')
  if (!ok) {
    setResponseStatus(event, 404)
    return htmlPage('Lien expiré ou introuvable', 'Ce lien de désinscription n\'est plus valide ou a déjà été utilisé.')
  }
  return htmlPage('Désinscription confirmée', 'Votre adresse e-mail a bien été retirée de notre liste de diffusion.')
})
