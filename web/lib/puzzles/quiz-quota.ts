import { consumeCoach } from '@/lib/research/explain'

export function consumeForQuiz(userId: string) {
  return consumeCoach(userId)
}
