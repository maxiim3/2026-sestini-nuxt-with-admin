import { type MailContext, type OutboxMail, outboxMailer } from '../../../server/utils/mailer'

/** Boîte en mémoire qui annonce les e-mails comme remis, sauf aux adresses de `failing`. */
export function testMail() {
  const outbox: OutboxMail[] = []
  const failing = new Set<string>()
  const local = outboxMailer(outbox)
  const context: MailContext = {
    origin: 'https://www.mich-pizza.fr',
    mailer: {
      async send(mail) {
        if (failing.has(mail.to)) throw new Error('panne simulée')
        await local.send(mail)
        return { delivered: true }
      },
    },
  }
  /** Fin du lien `path` reçu dans le dernier e-mail : jeton ou code */
  const received = (to: string, path: string) =>
    outbox.find(m => m.to === to)!.text.match(new RegExp(`https://www\\.mich-pizza\\.fr${path}([\\w-]+)`))![1]!
  return { context, outbox, failing, received }
}
