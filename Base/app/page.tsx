import { headers } from 'next/headers'
import { ChessStudio } from '@/components/chess-studio'
import { auth } from '@/lib/auth'
import { EMPTY_CHESS_PROGRESS, getChessProgress } from '@/lib/progress'

export default async function Page() {
  const session = await auth.api.getSession({ headers: await headers() })
  const progress = session?.user ? await getChessProgress(session.user.id) : EMPTY_CHESS_PROGRESS

  return (
    <ChessStudio
      player={session?.user ? { name: session.user.name, email: session.user.email } : null}
      initialProgress={progress}
    />
  )
}
