// File types: mime types and file extensions.

const EXT_MIME: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic', avif: 'image/avif',
  mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm',
  mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', ogg: 'audio/ogg', aac: 'audio/aac', flac: 'audio/flac',
}

const MIME_EXT: Record<string, string> = {
  ...Object.fromEntries(Object.entries(EXT_MIME).map(([ext, mime]) => [mime, ext])),
  'image/jpeg': 'jpg', 'audio/mp3': 'mp3', 'audio/x-wav': 'wav', 'audio/wave': 'wav', 'audio/x-m4a': 'm4a',
}

/** A short extension at the end of a file name or URL path, lower case. */
const extOf = (name: string) => name.split(/[?#]/)[0].match(/\.([a-z0-9]{1,5})$/i)?.[1].toLowerCase()

export const extFor = (mime: string) => MIME_EXT[mime] ?? 'bin'

export const mimeFromName = (name: string): string | undefined => EXT_MIME[extOf(name) ?? '']

/** The mime type as sent when we know it, else a guess from the name, else null. Unknown types are never stored. */
export function mediaMime(sent: string | null | undefined, name: string): string | null {
  const mime = (sent ?? '').split(';')[0].trim().toLowerCase()
  if (MIME_EXT[mime]) return mime
  return mimeFromName(name) ?? null
}
