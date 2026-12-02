import type { LessonSummary } from '@atelier/chess'

export type OpeningTopicId =
  | 'bird'
  | 'london'
  | 'italian'
  | 'ruy'
  | 'scotch'
  | 'petroff'
  | 'caro'
  | 'french'
  | 'scandinavian'
  | 'sicilian'
  | 'qg'
  | 'semi-slav'
  | 'slav'
  | 'catalan'
  | 'nimzo'
  | 'qid'
  | 'grunfeld'
  | 'kid'
  | 'benoni'
  | 'english'
  | 'reti'
  | 'games'
  | 'strategy'

export type OpeningTopic = {
  id: OpeningTopicId
  name: string
  short: string
  blurb: string
  order: number
}

export const OPENING_TOPICS: OpeningTopic[] = [
  {
    id: 'italian',
    name: 'Italian Game',
    short: 'Italian',
    blurb: 'Classic 1.e4 e5 development course.',
    order: 0,
  },
  {
    id: 'ruy',
    name: 'Ruy Lopez',
    short: 'Ruy',
    blurb: '1.e4 e5 2.Nf3 Nc6 3.Bb5 — Closed Spanish, Berlin, and Open ideas.',
    order: 1,
  },
  {
    id: 'scotch',
    name: 'Scotch Game',
    short: 'Scotch',
    blurb: '1.e4 e5 2.Nf3 Nc6 3.d4 — open centre, Kasparov-era mainstay.',
    order: 2,
  },
  {
    id: 'petroff',
    name: 'Petroff Defense',
    short: 'Petroff',
    blurb: '1.e4 e5 2.Nf3 Nf6 — solid elite reply; Karpov/Kramnik territory.',
    order: 3,
  },
  {
    id: 'sicilian',
    name: 'Sicilian Defense',
    short: 'Sicilian',
    blurb: '1.e4 c5 — Open Sicilian skeleton from MCO’s semi-open games.',
    order: 4,
  },
  {
    id: 'caro',
    name: 'Caro-Kann Defense',
    short: 'Caro-Kann',
    blurb: '1.e4 c6 — solid Black repertoire from MCO.',
    order: 5,
  },
  {
    id: 'french',
    name: 'French Defense',
    short: 'French',
    blurb: '1.e4 e6 — Classical and Advance ideas from MCO.',
    order: 6,
  },
  {
    id: 'scandinavian',
    name: 'Scandinavian Defense',
    short: 'Scandi',
    blurb: '1.e4 d5 — Classical …Qxd5–Qa5 and Modern …Nf6 from MCO.',
    order: 7,
  },
  {
    id: 'qg',
    name: 'Queen’s Gambit',
    short: 'Q. Gambit',
    blurb: '1.d4 d5 2.c4 — Declined, Accepted, and Exchange ideas.',
    order: 8,
  },
  {
    id: 'semi-slav',
    name: 'Semi-Slav Defense',
    short: 'Semi-Slav',
    blurb: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.Nc3 e6 — top-level workhorse.',
    order: 9,
  },
  {
    id: 'slav',
    name: 'Slav Defense',
    short: 'Slav',
    blurb: '1.d4 d5 2.c4 c6 — rock-solid Black reply from MCO.',
    order: 10,
  },
  {
    id: 'catalan',
    name: 'Catalan Opening',
    short: 'Catalan',
    blurb: '1.d4 Nf6 2.c4 e6 3.g3 — positional pressure; Kramnik/Carlsen favourite.',
    order: 11,
  },
  {
    id: 'nimzo',
    name: 'Nimzo-Indian Defense',
    short: 'Nimzo',
    blurb: '1.d4 Nf6 2.c4 e6 3.Nc3 Bb4 — pin, restrain e4, fight for dark squares.',
    order: 12,
  },
  {
    id: 'qid',
    name: 'Queen’s Indian Defense',
    short: 'Q. Indian',
    blurb: '1.d4 Nf6 2.c4 e6 3.Nf3 b6 — flexible anti-Nimzo; Karpov classic.',
    order: 13,
  },
  {
    id: 'grunfeld',
    name: 'Grünfeld Defense',
    short: 'Grünfeld',
    blurb: '1.d4 Nf6 2.c4 g6 3.Nc3 d5 — hypermodern centre strike; Fischer/Kasparov.',
    order: 14,
  },
  {
    id: 'kid',
    name: 'King’s Indian Defense',
    short: 'KID',
    blurb: '1.d4 Nf6 2.c4 g6 — Classical King’s Indian from MCO.',
    order: 15,
  },
  {
    id: 'benoni',
    name: 'Benoni Defense',
    short: 'Benoni',
    blurb: '1.d4 Nf6 2.c4 c5 — unbalanced structures strong players must handle.',
    order: 16,
  },
  {
    id: 'english',
    name: 'English Opening',
    short: 'English',
    blurb: '1.c4 — Symmetrical and reversed-Sicilian ideas from MCO.',
    order: 17,
  },
  {
    id: 'reti',
    name: 'Réti Opening',
    short: 'Réti',
    blurb: '1.Nf3 — flexible flank start; top scorer in 2000+ online data.',
    order: 18,
  },
  {
    id: 'london',
    name: 'London System',
    short: 'London',
    blurb: '1.d4 + Bf4 family from MCO’s Queen’s Pawn games.',
    order: 19,
  },
  {
    id: 'bird',
    name: 'Bird Opening',
    short: 'Bird',
    blurb: '1.f4 repertoire from MCO — main line, From’s Gambit, and ...c5.',
    order: 20,
  },
  {
    id: 'games',
    name: 'Annotated games',
    short: 'Games',
    blurb: 'Model games to see plans survive the opening.',
    order: 21,
  },
  {
    id: 'strategy',
    name: 'Strategy & imbalances',
    short: 'Strategy',
    blurb: 'Silman-style positional lessons — keep separate from repertoire drills.',
    order: 22,
  },
]

function haystack(lesson: LessonSummary) {
  return `${lesson.id} ${lesson.title} ${lesson.subtitle} ${lesson.copy}`.toLowerCase()
}

/** Opening family from a short string — title/subtitle first; never trust long copy alone. */
function openingTopicFromText(text: string): OpeningTopicId | null {
  if (/semi.?slav/.test(text)) return 'semi-slav'
  if (/queen'?s?\s*indian|\bq\.?\s*indian\b|\bqid\b/.test(text)) return 'qid'
  if (/gr[uü]nfeld/.test(text)) return 'grunfeld'
  if (/\bcatalan\b/.test(text)) return 'catalan'
  if (/\bscotch\b/.test(text)) return 'scotch'
  if (/petroff|petrov|russian\s*defense/.test(text)) return 'petroff'
  if (/\bbenoni\b/.test(text)) return 'benoni'
  if (/r[eé]ti|\breti\b/.test(text)) return 'reti'
  if (/\bbird\b/.test(text)) return 'bird'
  if (/\blondon\b/.test(text)) return 'london'
  if (/\bitalian\b/.test(text)) return 'italian'
  if (/ruy\s*lopez|spanish\s*(game|opening)|berlin\s*defense/.test(text)) return 'ruy'
  if (/queen'?s?\s*gambit|\bq\.?\s*gambit\b|\bqgd\b|\bqga\b/.test(text)) return 'qg'
  if (/caro.?kann|\bcaro\b/.test(text)) return 'caro'
  if (/\bfrench\b/.test(text)) return 'french'
  if (/\bscandinavian\b|\bscandi\b|center\s*counter/.test(text)) return 'scandinavian'
  if (/\bsicilian\b/.test(text)) return 'sicilian'
  if (/king'?s?\s*indian|\bkid\b/.test(text)) return 'kid'
  if (/nimzo/.test(text)) return 'nimzo'
  if (/\bslav\b/.test(text)) return 'slav'
  if (/\benglish\b/.test(text)) return 'english'
  return null
}

export function topicIdForLesson(lesson: LessonSummary): OpeningTopicId {
  const titleSub = `${lesson.title} ${lesson.subtitle}`.toLowerCase()
  const text = haystack(lesson)
  // Tournament Player chapters stay out of MCO topic chips / Games lane keywords.
  if (/tournament player|dvoretsky|yusupov|analysing your own|analyzing your own|chessplayer'?s strengths/.test(titleSub)) {
    return 'strategy'
  }
  // Model/sample games — title only. Copy often says “sample game” and was misrouting whole repertoires.
  if (/^sample game\b/.test(titleSub) || /capablanca|corzo|havana 1901|vienna gambit/.test(titleSub)) return 'games'
  // Prefer title/subtitle so long chapter copy cannot steal the topic.
  const fromTitle = openingTopicFromText(titleSub)
  if (fromTitle) return fromTitle
  const fromAll = openingTopicFromText(text)
  if (fromAll) return fromAll
  if (/reassess|silman|imbalance|diagram|space —|material —|initiative —|lead in development|king safety —|statics vs|planning —|pawn structure|minor piece|key file|weak square|control of a/.test(titleSub)) return 'strategy'
  if (/opening principles|spot the fork|foundations|tactics/.test(titleSub)) return 'strategy'
  return 'games'
}

/** Model games that illustrate an opening topic (Sample game — …). */
export function sampleGamesForTopic(lessons: LessonSummary[], topicId: OpeningTopicId) {
  if (topicId === 'games' || topicId === 'strategy') return [] as LessonSummary[]
  return lessons.filter((lesson) => {
    if (!/^sample game\b/i.test(lesson.title)) return false
    const rest = lesson.title.replace(/^sample game\s*[—–-]\s*/i, '').trim()
    return openingTopicFromText(rest.toLowerCase()) === topicId
  })
}

export function topicById(id: OpeningTopicId) {
  return OPENING_TOPICS.find((topic) => topic.id === id) ?? OPENING_TOPICS[0]!
}

export function groupLessonsByTopic(lessons: LessonSummary[]) {
  const map = new Map<OpeningTopicId, LessonSummary[]>()
  for (const topic of OPENING_TOPICS) map.set(topic.id, [])
  for (const lesson of lessons) {
    if (!isStudyChapter(lesson)) continue
    const id = topicIdForLesson(lesson)
    const bucket = map.get(id) ?? []
    bucket.push(lesson)
    map.set(id, bucket)
  }
  return OPENING_TOPICS
    .map((topic) => ({ topic, lessons: map.get(topic.id) ?? [] }))
    .filter((group) => group.lessons.length > 0)
}

/** Atlas/reference stubs and thin foundation builtins stay off the study shelf. */
export function isStudyChapter(lesson: LessonSummary) {
  const text = haystack(lesson)
  if (/reference map|variation atlas|atlas was trimmed|prefer the main repertoire/i.test(text)) return false
  // Keep Capablanca + Italian demo; hide generic foundation/tactics builtins from the book shelf.
  if (lesson.origin === 'builtin' && /opening principles|spot the fork|foundations|tactics/.test(text)) return false
  return true
}

export function chaptersForTopic(lessons: LessonSummary[], topicId: OpeningTopicId) {
  return lessons.filter((lesson) => topicIdForLesson(lesson) === topicId && isStudyChapter(lesson))
}

/** MCO opening chapters only — excludes model games that share topic keywords. */
export function mcoChaptersForTopic(lessons: LessonSummary[], topicId: OpeningTopicId) {
  const chapters = chaptersForTopic(lessons, topicId).filter((lesson) => {
    const titleSub = `${lesson.title} ${lesson.subtitle}`.toLowerCase()
    if (/^sample game\b|capablanca|corzo|havana 1901|vienna gambit|lichess|imported/.test(titleSub)) return false
    if (/reassess|silman|imbalance|diagram \d+/.test(titleSub)) return false
    return true
  })
  // Main repertoire first so opening chips open the spine chapter, not a side sketch.
  return [...chapters].sort((a, b) => {
    const ap = isPrimaryChapter(a, topicId) ? 0 : 1
    const bp = isPrimaryChapter(b, topicId) ? 0 : 1
    if (ap !== bp) return ap - bp
    return a.title.localeCompare(b.title)
  })
}

/** Prefer a clean chapter label inside a topic hub. */
export function chapterLabel(lesson: LessonSummary, topicId: OpeningTopicId) {
  const title = lesson.title
  if (topicId === 'bird') {
    if (/from/i.test(title)) return "From’s Gambit"
    if (/sicilian|c5/i.test(title)) return '...c5 lines'
    if (/reference|atlas/i.test(title)) return 'Reference'
    if (/repertoire/i.test(title)) return 'Main repertoire'
  }
  if (topicId === 'london') {
    if (/king.?s indian|fianchetto/i.test(title)) return 'vs King’s Indian'
    if (/reference|atlas/i.test(title)) return 'Reference'
    if (/repertoire/i.test(title)) return 'Main repertoire'
  }
  if (topicId === 'italian') {
    if (/pianissimo/i.test(title)) return 'Pianissimo'
    if (/repertoire|main/i.test(title)) return 'Main repertoire'
    if (/italian/i.test(title)) return 'Main line'
  }
  if (topicId === 'ruy') {
    if (/berlin/i.test(title)) return 'Berlin'
    if (/repertoire|main/i.test(title)) return 'Main repertoire'
  }
  if (topicId === 'scotch') {
    if (/mieses|4\.\.?n?xd4/i.test(title)) return 'Mieses'
    if (/repertoire|main/i.test(title)) return 'Main repertoire'
  }
  if (topicId === 'petroff') {
    if (/repertoire|main/i.test(title)) return 'Main repertoire'
  }
  if (topicId === 'qg') {
    if (/accepted|qga/i.test(title)) return 'Accepted'
    if (/exchange/i.test(title)) return 'Exchange'
    if (/repertoire|declined|main/i.test(title)) return 'Main repertoire'
  }
  if (topicId === 'semi-slav') {
    if (/meran/i.test(title)) return 'Meran'
    if (/repertoire|main/i.test(title)) return 'Main repertoire'
  }
  if (topicId === 'caro') {
    if (/advance/i.test(title)) return 'Advance Variation'
    if (/repertoire|classical|main/i.test(title)) return 'Main repertoire'
  }
  if (topicId === 'french') {
    if (/advance/i.test(title)) return 'Advance Variation'
    if (/repertoire|classical|main/i.test(title)) return 'Main repertoire'
  }
  if (topicId === 'scandinavian') {
    if (/modern/i.test(title)) return 'Modern Variation'
    if (/repertoire|classical|main/i.test(title)) return 'Main repertoire'
  }
  if (topicId === 'sicilian') {
    if (/najdorf/i.test(title)) return 'Najdorf sketch'
    if (/dragon/i.test(title)) return 'Dragon sketch'
    if (/repertoire|open|main/i.test(title)) return 'Main repertoire'
  }
  if (topicId === 'catalan') {
    if (/open/i.test(title)) return 'Open Catalan'
    if (/repertoire|main/i.test(title)) return 'Main repertoire'
  }
  if (topicId === 'kid') {
    if (/classical|repertoire|main/i.test(title)) return 'Main repertoire'
    if (/samisch|sämisch/i.test(title)) return 'Sämisch'
  }
  if (topicId === 'nimzo') {
    if (/rubinstein/i.test(title)) return 'Rubinstein'
    if (/repertoire|main/i.test(title)) return 'Main repertoire'
  }
  if (topicId === 'qid') {
    if (/repertoire|main/i.test(title)) return 'Main repertoire'
  }
  if (topicId === 'grunfeld') {
    if (/exchange/i.test(title)) return 'Exchange'
    if (/repertoire|main/i.test(title)) return 'Main repertoire'
  }
  if (topicId === 'benoni') {
    if (/modern/i.test(title)) return 'Modern Benoni'
    if (/repertoire|main/i.test(title)) return 'Main repertoire'
  }
  if (topicId === 'slav') {
    if (/exchange/i.test(title)) return 'Exchange'
    if (/repertoire|main/i.test(title)) return 'Main repertoire'
  }
  if (topicId === 'english') {
    if (/symmetrical/i.test(title)) return 'Symmetrical'
    if (/repertoire|main/i.test(title)) return 'Main repertoire'
  }
  if (topicId === 'reti') {
    if (/repertoire|main/i.test(title)) return 'Main repertoire'
  }
  if (topicId === 'games') {
    if (/capablanca|corzo/i.test(title)) return 'Corzo–Capablanca'
    const sample = /^Sample game\s*[—–-]\s*(.+?)(?:\s+illustration)?$/i.exec(title)
    if (sample) return sample[1]!.replace(/\s+illustration$/i, '').trim()
    return title.replace(/\s*,\s*Havana.*$/i, '').replace(/^Sample game\s*[—–-]\s*/i, '').trim() || title
  }
  if (topicId === 'strategy') {
    const diagram = /diagram\s*(\d+)/i.exec(`${lesson.title} ${lesson.subtitle}`)
    if (diagram) {
      const short = lesson.title
        .replace(/^Superior Minor Piece\s*[—–-]\s*/i, '')
        .replace(/^Pawn Structure\s*[—–-]\s*/i, '')
        .replace(/^Control of a (?:Key File|Hole\/Weak Square)\s*[—–-]\s*/i, '')
        .replace(/^Lead in Development\s*[—–-]\s*/i, '')
        .replace(/^King Safety\s*[—–-]\s*/i, '')
        .replace(/^Statics vs\.?\s*Dynamics\s*[—–-]\s*/i, '')
        .replace(/\s*\(Diagram\s*\d+\)\s*/i, '')
        .trim()
      return `D${diagram[1]} · ${short.slice(0, 22)}`
    }
  }
  return title.replace(/\s*\(MCO.*?\)\s*/i, '').replace(/\s*repertoire.*/i, 'Main repertoire').trim() || title
}

export function isPrimaryChapter(lesson: LessonSummary, topicId: OpeningTopicId) {
  const label = chapterLabel(lesson, topicId).toLowerCase()
  return label.includes('main') || label === 'main line'
}
