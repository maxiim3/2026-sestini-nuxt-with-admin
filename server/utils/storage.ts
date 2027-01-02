import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { put } from '@vercel/blob'
import { readEnv } from './env'

function localUploadDir(): string {
  return readEnv().vercel ? '/tmp/mich-uploads' : '.data/uploads'
}

/**
 * Stockage des médias : Vercel Blob si `BLOB_READ_WRITE_TOKEN` (ou `NUXT_BLOB_TOKEN`) est défini,
 * sinon disque local servi par `/media/…` (développement / démo).
 */
export async function storeMedia(file: { filename: string, type: string, data: Buffer }) {
  const safe = file.filename.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-+|-+$/g, '') || 'image'
  const pathname = `medias/${crypto.randomUUID().slice(0, 8)}-${safe}`
  const token = readEnv().blob.token
  if (token) {
    const blob = await put(pathname, file.data, { access: 'public', contentType: file.type, token })
    return { url: blob.url, pathname: blob.pathname }
  }
  const dir = localUploadDir()
  await mkdir(join(dir, 'medias'), { recursive: true })
  await writeFile(join(dir, pathname), file.data)
  return { url: `/media/${pathname.slice('medias/'.length)}`, pathname }
}

const SAFE_MEDIA_NAME_RE = /^[a-z0-9.-]+$/

export function isSafeMediaName(name: string): boolean {
  return Boolean(name) && !name.includes('..') && SAFE_MEDIA_NAME_RE.test(name)
}

export async function readLocalMedia(name: string, baseDir: string = localUploadDir()) {
  if (!isSafeMediaName(name)) return null
  return readFile(join(baseDir, 'medias', name)).catch(() => null)
}
