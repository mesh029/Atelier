import type { Chess } from 'chess.js'
import type { PieceStyle, PieceTheme } from '@atelier/chess'

type Piece = NonNullable<ReturnType<Chess['board']>[number][number]>
type PieceKind = Piece['type']
type ShapeProps = {
  fill: string
  stroke: string
  strokeWidth: number
  strokeLinejoin: 'round'
  strokeLinecap: 'round'
}

const palettes: Record<PieceTheme, { light: string; dark: string; lightStroke: string; darkStroke: string }> = {
  classic: { light: '#fffdf4', dark: '#343a31', lightStroke: '#4a5145', darkStroke: '#f7f5ef' },
  porcelain: { light: '#ffffff', dark: '#202a35', lightStroke: '#5b6673', darkStroke: '#f4f7fb' },
  sage: { light: '#eef3e4', dark: '#533b55', lightStroke: '#5d6a4f', darkStroke: '#f4ebf4' },
  neo: { light: '#f4f1ea', dark: '#2b2f36', lightStroke: '#6b7280', darkStroke: '#e8edf5' },
  ink: { light: '#f8f6f1', dark: '#1a1a1a', lightStroke: '#333', darkStroke: '#eee' },
  walnut: { light: '#f3e2c7', dark: '#4a2f1c', lightStroke: '#7a5535', darkStroke: '#f6e7d2' },
}

export const pieceThemeChoices: { id: PieceTheme; label: string }[] = [
  { id: 'classic', label: 'Classic' },
  { id: 'porcelain', label: 'Porcelain' },
  { id: 'sage', label: 'Sage & plum' },
  { id: 'neo', label: 'Neo' },
  { id: 'ink', label: 'Ink' },
  { id: 'walnut', label: 'Walnut' },
]

export const pieceStyleChoices: { id: PieceStyle; label: string; blurb: string }[] = [
  { id: 'staunton', label: 'Staunton', blurb: 'Tournament classic' },
  { id: 'merida', label: 'Merida', blurb: 'Full & rounded' },
  { id: 'spatial', label: 'Spatial', blurb: 'Angular geometry' },
  { id: 'alpha', label: 'Alpha', blurb: 'Tall modern cut' },
  { id: 'fantasy', label: 'Fantasy', blurb: 'Ornate crowns' },
  { id: 'letter', label: 'Letter', blurb: 'Clear KQRBNP' },
]

function staunton(kind: PieceKind, common: ShapeProps, stroke: string) {
  const base = <path d="M12 55h40v5H12zM16 50h32l-3 5H19z" {...common} />
  const shapes = {
    p: <><circle cx="32" cy="19" r="8" {...common}/><path d="M27 27c0 7-4 10-7 15l-3 8h30l-3-8c-3-5-7-8-7-15z" {...common}/></>,
    r: <><path d="M16 10h8v8h5v-8h7v8h5v-8h7v14l-4 3v18l4 5H16l4-5V27l-4-3z" {...common}/><path d="M21 33h22M20 46h24" fill="none" stroke={stroke} strokeWidth="1.5"/></>,
    n: <><path d="M17 49c1-10 5-17 15-22l-7-8 11-2 4-9 3 10 8 5-5 5c-1 4 1 9 4 14l3 7z" {...common}/><circle cx="41" cy="19" r="1.7" fill={stroke}/><path d="M20 43h26" fill="none" stroke={stroke} strokeWidth="1.5"/></>,
    b: <><path d="M32 8c-8 6-10 13-5 20-5 5-9 12-10 21h30c-1-9-5-16-10-21 5-7 3-14-5-20z" {...common}/><path d="m28 17 8 9M19 43h26" fill="none" stroke={stroke} strokeWidth="2"/></>,
    q: <><path d="m14 17 10 9 8-14 8 14 10-9-3 15 4 17H13l4-17z" {...common}/><circle cx="14" cy="15" r="3" {...common}/><circle cx="32" cy="10" r="3" {...common}/><circle cx="50" cy="15" r="3" {...common}/><path d="M18 42h28" fill="none" stroke={stroke} strokeWidth="1.5"/></>,
    k: <><path d="M28 7h8v8h8v7h-8v6c7 4 11 11 12 22H16c1-11 5-18 12-22v-6h-8v-7h8z" {...common}/><path d="M18 43h28M32 8v12" fill="none" stroke={stroke} strokeWidth="1.8"/></>,
  }
  return <>{shapes[kind]}{base}</>
}

function merida(kind: PieceKind, common: ShapeProps, stroke: string) {
  const base = <path d="M10 56h44v4H10zM14 49h36l-4 7H18z" {...common} />
  const shapes = {
    p: <><circle cx="32" cy="18" r="9.5" {...common}/><path d="M24 28c1 8-2 13-6 18l-2 7h32l-2-7c-4-5-7-10-6-18z" {...common}/></>,
    r: <><path d="M15 9h7v9h5V9h8v9h5V9h9v16l-5 4v17l5 6H15l5-6V29l-5-4z" {...common}/><path d="M20 31h24M19 45h26" fill="none" stroke={stroke} strokeWidth="1.6"/></>,
    n: <><path d="M15 50c2-12 7-20 18-25l-8-9 13-1 5-10 2 11 9 4-6 6c0 5 2 10 5 16l4 8z" {...common}/><circle cx="42" cy="18" r="2" fill={stroke}/><path d="M18 44h28" fill="none" stroke={stroke} strokeWidth="1.6"/></>,
    b: <><path d="M32 6c-10 7-12 15-6 23-6 6-11 14-12 24h36c-1-10-6-18-12-24 6-8 4-16-6-23z" {...common}/><path d="m27 16 10 11M17 44h30" fill="none" stroke={stroke} strokeWidth="2"/></>,
    q: <><path d="m12 16 11 10 9-16 9 16 11-10-4 17 5 18H11l5-18z" {...common}/><circle cx="12" cy="14" r="3.4" {...common}/><circle cx="32" cy="8" r="3.4" {...common}/><circle cx="52" cy="14" r="3.4" {...common}/><path d="M16 43h32" fill="none" stroke={stroke} strokeWidth="1.6"/></>,
    k: <><path d="M27 5h10v9h9v8h-9v7c8 4 13 12 14 24H13c1-12 6-20 14-24v-7h-9v-8h9z" {...common}/><path d="M16 44h32M32 6v14" fill="none" stroke={stroke} strokeWidth="2"/></>,
  }
  return <>{shapes[kind]}{base}</>
}

function spatial(kind: PieceKind, common: ShapeProps, stroke: string) {
  const base = <path d="M14 54h36v6H14z" {...common} />
  const shapes = {
    p: <><path d="M32 10 42 24 38 48H26L22 24z" {...common}/><circle cx="32" cy="16" r="5" fill={stroke}/></>,
    r: <><path d="M18 12h8v8h4v-8h8v8h4v-8h8v12l-6 4v20l6 6H18l6-6V28l-6-4z" {...common}/></>,
    n: <><path d="M18 50 22 28l12-8-6-10 14 2 6 8-8 6 4 12 8 14z" {...common}/><path d="M24 40h20" fill="none" stroke={stroke} strokeWidth="1.5"/></>,
    b: <><path d="M32 8 44 28 38 50H26L20 28z" {...common}/><path d="M32 18v20M24 34h16" fill="none" stroke={stroke} strokeWidth="1.8"/></>,
    q: <><path d="M16 18 24 30 32 12l8 18 8-12-4 18 4 20H16l4-20z" {...common}/><path d="M20 40h24" fill="none" stroke={stroke} strokeWidth="1.5"/></>,
    k: <><path d="M26 10h12v8h8v8h-8v8c8 2 12 10 14 22H20c2-12 6-20 14-22v-8h-8v-8h8z" {...common}/></>,
  }
  return <>{shapes[kind]}{base}</>
}

function alpha(kind: PieceKind, common: ShapeProps, stroke: string) {
  const base = <path d="M13 56h38v3H13zM17 51h30l-2 5H19z" {...common} />
  const shapes = {
    p: <><ellipse cx="32" cy="17" rx="7" ry="8" {...common}/><path d="M26 26c0 9-3 14-6 18l-2 7h28l-2-7c-3-4-6-9-6-18z" {...common}/></>,
    r: <><path d="M18 11h6v7h5v-7h6v7h5v-7h6v13l-3 2v20l3 5H18l3-5V26l-3-2z" {...common}/><path d="M22 34h20" fill="none" stroke={stroke} strokeWidth="1.4"/></>,
    n: <><path d="M18 50c1-11 6-18 16-23l-6-7 10-3 3-8 4 9 7 4-4 5c0 4 2 9 4 14l3 9z" {...common}/><circle cx="40" cy="18" r="1.5" fill={stroke}/></>,
    b: <><path d="M32 9c-7 5-9 12-4 18-5 5-8 12-9 20h26c-1-8-4-15-9-20 5-6 3-13-4-18z" {...common}/><path d="m29 18 6 7" fill="none" stroke={stroke} strokeWidth="1.8"/></>,
    q: <><path d="m15 18 9 8 8-13 8 13 9-8-3 14 3 16H15l3-16z" {...common}/><circle cx="15" cy="16" r="2.6" {...common}/><circle cx="32" cy="11" r="2.6" {...common}/><circle cx="49" cy="16" r="2.6" {...common}/></>,
    k: <><path d="M29 8h6v7h7v6h-7v5c6 3 10 10 11 21H18c1-11 5-18 11-21v-5h-7v-6h7z" {...common}/><path d="M32 9v11" fill="none" stroke={stroke} strokeWidth="1.6"/></>,
  }
  return <>{shapes[kind]}{base}</>
}

function fantasy(kind: PieceKind, common: ShapeProps, stroke: string) {
  const base = <path d="M11 55h42v5H11zM15 49h34c-2 3-4 6-6 6H21c-2 0-4-3-6-6z" {...common} />
  const shapes = {
    p: <><circle cx="32" cy="16" r="7" {...common}/><path d="M32 10c-2 0-3 2-3 3s1 2 3 2 3-1 3-2-1-3-3-3z" fill={stroke}/><path d="M25 25c1 8-1 14-5 19l-2 6h28l-2-6c-4-5-6-11-5-19z" {...common}/></>,
    r: <><path d="M16 8h7l2 6h4l2-6h6l2 6h4l2-6h7v15l-5 3v18l5 6H16l5-6V26l-5-3z" {...common}/><path d="M21 30h22M20 44h24" fill="none" stroke={stroke} strokeWidth="1.4"/></>,
    n: <><path d="M16 50c2-12 8-19 18-24l-7-8 12-3 5-9 1 11 9 5-6 5c1 5 3 10 6 16l4 7z" {...common}/><path d="M36 16c2 0 3 1 3 2" fill="none" stroke={stroke} strokeWidth="1.4"/><circle cx="41" cy="18" r="1.5" fill={stroke}/></>,
    b: <><path d="M32 6c-9 6-11 14-5 21-6 6-10 13-11 22h32c-1-9-5-16-11-22 6-7 4-15-5-21z" {...common}/><path d="M32 12v8M28 16h8M20 42h24" fill="none" stroke={stroke} strokeWidth="1.6"/></>,
    q: <><path d="m13 15 10 10 9-15 9 15 10-10-4 16 5 18H12l5-18z" {...common}/><circle cx="13" cy="13" r="3.2" {...common}/><circle cx="32" cy="8" r="3.2" {...common}/><circle cx="51" cy="13" r="3.2" {...common}/><path d="M18 41h28" fill="none" stroke={stroke} strokeWidth="1.4"/></>,
    k: <><path d="M28 5h8v7h8v7h-8v5c8 4 12 12 13 23H15c1-11 5-19 13-23v-5h-8v-7h8z" {...common}/><path d="M18 42h28M32 6v12M26 12h12" fill="none" stroke={stroke} strokeWidth="1.7"/></>,
  }
  return <>{shapes[kind]}{base}</>
}

function letter(kind: PieceKind, common: ShapeProps, stroke: string) {
  const glyph = { p: 'P', r: 'R', n: 'N', b: 'B', q: 'Q', k: 'K' }[kind]
  return (
    <>
      <rect x="10" y="10" width="44" height="44" rx="10" {...common} />
      <text
        x="32"
        y="40"
        textAnchor="middle"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontSize="28"
        fontWeight="700"
        fill={stroke}
      >
        {glyph}
      </text>
    </>
  )
}

function shapesFor(style: PieceStyle, kind: PieceKind, common: ShapeProps, stroke: string) {
  switch (style) {
    case 'merida':
      return merida(kind, common, stroke)
    case 'spatial':
      return spatial(kind, common, stroke)
    case 'alpha':
      return alpha(kind, common, stroke)
    case 'fantasy':
      return fantasy(kind, common, stroke)
    case 'letter':
      return letter(kind, common, stroke)
    default:
      return staunton(kind, common, stroke)
  }
}

export function PieceArt({
  piece,
  theme,
  style = 'staunton',
  className,
}: {
  piece: Piece
  theme: PieceTheme
  style?: PieceStyle
  className?: string
}) {
  const palette = palettes[theme]
  const fill = piece.color === 'w' ? palette.light : palette.dark
  const stroke = piece.color === 'w' ? palette.lightStroke : palette.darkStroke
  const common: ShapeProps = {
    fill,
    stroke,
    strokeWidth: theme === 'neo' || style === 'spatial' || style === 'alpha' ? 1.5 : 2.1,
    strokeLinejoin: 'round',
    strokeLinecap: 'round',
  }
  return (
    <svg
      className={[
        'piece-art',
        `piece-${theme}`,
        `piece-style-${style}`,
        piece.color === 'w' ? 'white-piece' : 'black-piece',
        className,
      ].filter(Boolean).join(' ')}
      viewBox="0 0 64 64"
      aria-hidden="true"
    >
      {shapesFor(style, piece.type, common, stroke)}
    </svg>
  )
}

/** Mini knight preview for the theme picker. */
export function PieceStylePreview({ style, theme = 'classic' }: { style: PieceStyle; theme?: PieceTheme }) {
  const piece = { type: 'n' as const, color: 'w' as const, square: 'b1' as const }
  return (
    <span className="piece-style-preview" aria-hidden="true">
      <PieceArt piece={piece} theme={theme} style={style} />
    </span>
  )
}

export { palettes as pieceThemeColors }
