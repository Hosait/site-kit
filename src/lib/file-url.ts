/**
 * Where uploaded files are served. On Hosait (S3_BUCKET set) they lie under `public/<collection>` in
 * s3.hosait.com, which is publicly readable; locally Payload serves them from disk.
 */
export const s3PublicBase = process.env.S3_BUCKET
  ? `${(process.env.S3_ENDPOINT || 'https://s3.hosait.com').replace(/\/$/, '')}/${process.env.S3_BUCKET}`
  : ''

/** The public address of an uploaded file (an image size's file too). */
export function publicFileURL(collection: string, filename: string, prefix?: string | null): string {
  const name = encodeURIComponent(filename)
  return s3PublicBase ? `${s3PublicBase}/${prefix || `public/${collection}`}/${name}` : `/api/${collection}/file/${name}`
}
