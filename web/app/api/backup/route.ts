import { requireUser } from '@/lib/current-user'
import {
  backupFilename,
  exportAtelierBackup,
  importAtelierBackup,
} from '@/lib/backup/atelier-backup'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Download a full curriculum JSON backup. */
export async function GET() {
  await requireUser()
  try {
    const backup = await exportAtelierBackup()
    const body = JSON.stringify(backup, null, 2)
    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${backupFilename(backup)}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : 'Export failed.' },
      { status: 500 },
    )
  }
}

/** Restore a curriculum backup into this database (wipes curriculum tables first). */
export async function POST(request: Request) {
  await requireUser()
  try {
    const contentType = request.headers.get('content-type') || ''
    let payload: unknown
    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData()
      const file = form.get('file')
      if (!(file instanceof File)) {
        return Response.json({ error: 'Attach a backup JSON file as "file".' }, { status: 400 })
      }
      payload = JSON.parse(await file.text())
    } else {
      payload = await request.json()
    }
    const result = await importAtelierBackup(payload, { wipe: true })
    return Response.json({ ok: true, ...result })
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : 'Import failed.' },
      { status: 400 },
    )
  }
}
