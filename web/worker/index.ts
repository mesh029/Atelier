import { processNextJob } from '../lib/jobs'

async function loop() {
  for (;;) {
    const worked = await processNextJob().catch((error) => {
      console.error(error instanceof Error ? error.message : error)
      return false
    })
    await new Promise((resolve) => setTimeout(resolve, worked ? 250 : 1500))
  }
}

void loop()
