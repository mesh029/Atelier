import { useMemo, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Chess } from 'chess.js'
import Svg, { Line, Polygon } from 'react-native-svg'
import type { ArrowMark, Square, StudyNode } from '@atelier/chess'

const files = 'abcdefgh'
const light = '#eeeed2'
const dark = '#55713d'

function squareAt(locationX: number, locationY: number, size: number, flipped: boolean): Square | null {
  const file = Math.floor((locationX / size) * 8)
  const rank = Math.floor((locationY / size) * 8)
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null
  const actualFile = flipped ? 7 - file : file
  const actualRank = flipped ? rank + 1 : 8 - rank
  return `${files[actualFile]}${actualRank}` as Square
}

export function StudyBoard({
  node,
  flipped,
  interactive,
  onMove,
  onArrow,
}: {
  node: StudyNode
  flipped: boolean
  interactive: 'move' | 'arrow'
  onMove: (from: Square, to: Square) => void
  onArrow: (from: Square, to: Square) => void
}) {
  const [size, setSize] = useState(320)
  const [draft, setDraft] = useState<Square | null>(null)
  const game = useMemo(() => new Chess(node.fen), [node.fen])
  const board = game.board()
  const cell = size / 8
  const ranks = flipped ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1]
  const fileOrder = flipped ? [...files].reverse().join('') : files

  return (
    <View onLayout={(event) => setSize(Math.min(event.nativeEvent.layout.width, 520))} style={{ width: '100%', aspectRatio: 1, maxWidth: 520 }}>
      <Pressable
        onPressIn={(event) => setDraft(squareAt(event.nativeEvent.locationX, event.nativeEvent.locationY, size, flipped))}
        onPressOut={(event) => {
          const from = draft
          const to = squareAt(event.nativeEvent.locationX, event.nativeEvent.locationY, size, flipped)
          setDraft(null)
          if (!from || !to || from === to) return
          if (interactive === 'arrow') onArrow(from, to)
          else onMove(from, to)
        }}
        style={{ width: size, height: size }}
      >
        <View style={{ flex: 1 }}>
          {ranks.map((rank) => (
            <View key={rank} style={{ flexDirection: 'row', height: cell }}>
              {fileOrder.split('').map((file, index) => {
                const name = `${file}${rank}`
                const piece = board[8 - rank][files.indexOf(file)]
                const lightSquare = (files.indexOf(file) + rank) % 2 === 1
                const marked = node.marks.find((mark) => mark.square === name)
                return (
                  <View key={name} style={{ width: cell, height: cell, backgroundColor: marked ? '#e7cc3380' : lightSquare ? light : dark, alignItems: 'center', justifyContent: 'center' }}>
                    {piece ? <Text style={{ fontSize: cell * 0.62, color: piece.color === 'w' ? '#fffdf4' : '#343a31' }}>{glyph(piece.type, piece.color)}</Text> : null}
                    {index === 0 ? <Text style={{ position: 'absolute', top: 2, left: 2, fontSize: 9, color: lightSquare ? '#769656' : '#eeeed2' }}>{rank}</Text> : null}
                  </View>
                )
              })}
            </View>
          ))}
        </View>
        <Svg style={{ position: 'absolute', left: 0, top: 0 }} width={size} height={size} pointerEvents="none">
          {node.arrows.map((arrow) => <Arrow key={`${arrow.from}${arrow.to}`} arrow={arrow} cell={cell} flipped={flipped} />)}
        </Svg>
      </Pressable>
    </View>
  )
}

function glyph(type: string, color: 'w' | 'b') {
  const white: Record<string, string> = { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' }
  const black: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
  return (color === 'w' ? white : black)[type]
}

function center(square: Square, cell: number, flipped: boolean) {
  const file = files.indexOf(square[0])
  const rank = Number(square[1])
  const x = ((flipped ? 7 - file : file) + 0.5) * cell
  const y = ((flipped ? rank - 1 : 8 - rank) + 0.5) * cell
  return { x, y }
}

function Arrow({ arrow, cell, flipped }: { arrow: ArrowMark; cell: number; flipped: boolean }) {
  const from = center(arrow.from, cell, flipped)
  const to = center(arrow.to, cell, flipped)
  const color = arrow.color === 'blue' ? '#4c8fd4' : arrow.color === 'coral' ? '#d65b4f' : '#e6a23c'
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = Math.hypot(dx, dy) || 1
  const ux = dx / length
  const uy = dy / length
  const tipX = to.x - ux * cell * 0.28
  const tipY = to.y - uy * cell * 0.28
  const baseX = tipX - ux * cell * 0.22
  const baseY = tipY - uy * cell * 0.22
  const px = -uy
  const py = ux
  const half = cell * 0.12
  return (
    <>
      <Line x1={from.x + ux * cell * 0.16} y1={from.y + uy * cell * 0.16} x2={baseX} y2={baseY} stroke={color} strokeWidth={cell * 0.12} strokeLinecap="round" opacity={0.72} />
      <Polygon points={`${tipX},${tipY} ${baseX + px * half},${baseY + py * half} ${baseX - px * half},${baseY - py * half}`} fill={color} opacity={0.72} />
    </>
  )
}
