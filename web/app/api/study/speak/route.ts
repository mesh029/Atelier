import Groq from 'groq-sdk'
import { NextResponse } from 'next/server'

export const runtime = 'nodejs'

/** Orpheus English hard limit (Groq docs). */
const CHUNK = 200

function chunkForOrpheus(text: string) {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return [] as string[]
  if (clean.length <= CHUNK) return [clean]

  const parts: string[] = []
  let rest = clean
  while (rest.length > CHUNK) {
    const window = rest.slice(0, CHUNK)
    const breakAt = Math.max(
      window.lastIndexOf('. '),
      window.lastIndexOf('! '),
      window.lastIndexOf('? '),
      window.lastIndexOf('; '),
      window.lastIndexOf(', '),
      window.lastIndexOf(' '),
    )
    const cut = breakAt > 40 ? breakAt + 1 : CHUNK
    parts.push(rest.slice(0, cut).trim())
    rest = rest.slice(cut).trim()
  }
  if (rest) parts.push(rest)
  return parts.slice(0, 8) // keep reads snappy
}

/** Minimal WAV concat (same format PCM chunks from Orpheus). */
function concatWavBuffers(buffers: Buffer[]) {
  if (buffers.length === 1) return buffers[0]!
  const datas: Buffer[] = []
  let totalData = 0
  let sampleRate = 24000
  let channels = 1
  let bits = 16
  for (const buf of buffers) {
    if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF') {
      datas.push(buf)
      totalData += buf.length
      continue
    }
    sampleRate = buf.readUInt32LE(24) || sampleRate
    channels = buf.readUInt16LE(22) || channels
    bits = buf.readUInt16LE(34) || bits
    // find data chunk
    let offset = 12
    let dataStart = 44
    let dataSize = buf.length - 44
    while (offset + 8 <= buf.length) {
      const id = buf.toString('ascii', offset, offset + 4)
      const size = buf.readUInt32LE(offset + 4)
      if (id === 'data') {
        dataStart = offset + 8
        dataSize = size
        break
      }
      offset += 8 + size
    }
    const slice = buf.subarray(dataStart, dataStart + dataSize)
    datas.push(slice)
    totalData += slice.length
  }
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + totalData, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(channels, 22)
  header.writeUInt32LE(sampleRate, 24)
  header.writeUInt32LE(sampleRate * channels * (bits / 8), 28)
  header.writeUInt16LE(channels * (bits / 8), 32)
  header.writeUInt16LE(bits, 34)
  header.write('data', 36)
  header.writeUInt32LE(totalData, 40)
  return Buffer.concat([header, ...datas])
}

export async function POST(request: Request) {
  const key = process.env.GROQ_API_KEY
  if (!key) {
    return NextResponse.json({ error: 'GROQ_API_KEY missing' }, { status: 503 })
  }

  let body: { text?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const text = String(body.text || '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text) return NextResponse.json({ error: 'Empty text' }, { status: 400 })

  const chunks = chunkForOrpheus(text)
  const groq = new Groq({ apiKey: key })
  const voice = process.env.GROQ_TTS_VOICE || 'troy'
  const model = process.env.GROQ_TTS_MODEL || 'canopylabs/orpheus-v1-english'

  try {
    const buffers: Buffer[] = []
    for (const chunk of chunks) {
      const speech = await groq.audio.speech.create({
        model,
        voice,
        input: chunk,
        response_format: 'wav',
      })
      buffers.push(Buffer.from(await speech.arrayBuffer()))
    }
    const wav = concatWavBuffers(buffers)
    return new NextResponse(wav, {
      status: 200,
      headers: {
        'content-type': 'audio/wav',
        'cache-control': 'private, max-age=3600',
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'TTS failed'
    const terms = /terms acceptance|model_terms_required/i.test(message)
    return NextResponse.json(
      { error: message, fallback: 'browser', termsRequired: terms },
      { status: terms ? 503 : 502 },
    )
  }
}
