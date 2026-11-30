import { requireUser } from '@/lib/current-user'
import { AppShell } from '@/components/app-shell'
import { LichessPanel } from '@/components/lichess-panel'

export default async function LichessPage() {
  const user = await requireUser()
  return (
    <AppShell
      active="/library/lichess"
      title="Lichess games"
      intro="Link your handle, sync recent games, then study the openings you actually play. Coach notes and engine checks stay tied to the current FEN."
    >
      <LichessPanel />
    </AppShell>
  )
}
