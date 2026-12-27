import type { H3Event } from 'h3'
import { Resend } from 'resend'

export interface Mail {
  to: string
  subject: string
  html: string
  text: string
}

/** Seul point d'envoi d'e-mails : Resend, ou une boîte en mémoire (développement et tests). */
export interface Mailer {
  send: (mail: Mail) => Promise<{ delivered: boolean }>
}

/** Ce qu'un service reçoit pour écrire à quelqu'un : par où envoyer, et l'origine des liens. */
export interface MailContext {
  mailer: Mailer
  origin: string
}

export type OutboxMail = Mail & { at: string }

const OUTBOX_SIZE = 10

/** Derniers e-mails non envoyés, dont le lien de connexion en développement */
export const devOutbox: OutboxMail[] = []

export function resendMailer(config: { apiKey: string, from: string }): Mailer {
  return {
    async send({ to, subject, html, text }) {
      const { error } = await new Resend(config.apiKey).emails.send({ from: config.from, to, subject, html, text })
      if (error) throw createError({ statusCode: 502, statusMessage: `Envoi de l'e-mail impossible : ${error.message}` })
      return { delivered: true }
    },
  }
}

export function outboxMailer(outbox: OutboxMail[] = devOutbox): Mailer {
  return {
    async send(mail) {
      if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
        console.warn(`[mail] (non envoyé, NUXT_RESEND_API_KEY absente) → ${mail.to} : ${mail.subject}`)
      }
      else {
        console.info(`[mail] (non envoyé, Resend non configuré) → ${mail.to} : ${mail.subject}\n${mail.text}`)
      }
      outbox.unshift({ ...mail, at: new Date().toISOString() })
      outbox.length = Math.min(outbox.length, OUTBOX_SIZE)
      return { delivered: false }
    },
  }
}

/** Resend si NUXT_RESEND_API_KEY est défini, sinon la boîte en mémoire */
export function useMailer(): Mailer {
  const { resend } = useRuntimeConfig()
  return resend.apiKey ? resendMailer(resend) : outboxMailer()
}

/** Liens des e-mails publics : adresse officielle (NUXT_SITE_URL) en production, adresse de la requête ailleurs. */
export function publicMailContext(event: H3Event): MailContext {
  const siteUrl = process.env.VERCEL_ENV === 'production' ? getSiteConfig(event).url : undefined
  return { mailer: useMailer(), origin: siteUrl?.replace(/\/+$/, '') || getRequestURL(event).origin }
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}
