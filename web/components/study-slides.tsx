'use client'

import { ArrowLeft, ArrowRight, AudioLines, Sparkles } from 'lucide-react'
import type { ChapterSlide, SlideCurriculum } from '@/lib/study/slide-curriculum'

type Props = {
  curriculum: SlideCurriculum
  slideIndex: number
  unlockedBoardIds: string[]
  visitedPuzzleIds: string[]
  boardModuleComplete: boolean
  puzzleModuleComplete: boolean
  puzzleSolveProgress?: string | null
  canStepBoard: boolean
  nextBoardSan: string | null
  moveNote?: string | null
  moveEyebrow?: string | null
  celebrate: boolean
  voiceOn: boolean
  chapterProgressLabel: string
  canPrevChapter: boolean
  canNextChapter: boolean
  studied: boolean
  onBack: () => void
  onNext: () => void
  onContinueReading: () => void
  onContinuePuzzles: () => void
  onOpenPuzzles: () => void
  onListen: (text: string) => void
  onPrevChapter: () => void
  onNextChapter: () => void
  onMarkStudied: () => void
}

export function StudySlides({
  curriculum,
  slideIndex,
  unlockedBoardIds,
  visitedPuzzleIds,
  boardModuleComplete,
  puzzleModuleComplete,
  puzzleSolveProgress = null,
  canStepBoard,
  nextBoardSan,
  moveNote,
  moveEyebrow,
  celebrate,
  voiceOn,
  chapterProgressLabel,
  canPrevChapter,
  canNextChapter,
  studied,
  onBack,
  onNext,
  onContinueReading,
  onContinuePuzzles,
  onOpenPuzzles,
  onListen,
  onPrevChapter,
  onNextChapter,
  onMarkStudied,
}: Props) {
  const slide: ChapterSlide | undefined = curriculum.slides[slideIndex]
  if (!slide) return null

  const total = curriculum.slides.length
  const atLast = slideIndex >= total - 1
  const onBoard = slide.kind === 'board'
  const onPuzzle = slide.kind === 'puzzle'
  const boardLockedDone = onBoard && slide.requireBoardComplete && !boardModuleComplete && canStepBoard
  const puzzleLocked = onPuzzle && slide.requirePuzzleVisit && !puzzleModuleComplete
  // Labels stay arrow-free — the button already renders <ArrowRight />.
  const continueLabel = celebrate || (atLast && !boardLockedDone && !puzzleLocked)
    ? 'Chapter clear! ★'
    : onBoard && boardLockedDone
      ? (nextBoardSan ? `Next: ${nextBoardSan}` : 'Next move')
      : onBoard && !canStepBoard && !boardModuleComplete
        ? 'Continue reading'
        : puzzleLocked
          ? 'Open puzzles'
          : atLast
            ? 'Finish chapter ★'
            : 'Next slide'

  const spoken = onBoard && moveNote
    ? moveNote
    : [slide.title, slide.body, slide.takeaway].filter(Boolean).join('. ')

  return (
    <div className={`study-slides slide-${slide.kind}${celebrate ? ' slides-done' : ''}`} aria-live="polite">
      <div className="study-slides-scroll">
        <div className="study-slides-progress" aria-label={`Slide ${slideIndex + 1} of ${total}`}>
          {curriculum.slides.map((item, index) => (
            <span
              key={item.id}
              className={`study-slide-dot${index === slideIndex ? ' current' : ''}${index < slideIndex ? ' passed' : ''}${item.kind === 'board' ? ' board' : ''}${item.kind === 'puzzle' ? ' puzzle' : ''}${unlockedBoardIds.includes(item.id) || visitedPuzzleIds.includes(item.id) ? ' unlocked' : ''}`}
              title={item.title}
            />
          ))}
          <span className="study-slides-count">{slideIndex + 1}/{total}</span>
        </div>

        {onBoard ? (
          <article className="study-slide-card study-slide-board-live">
            <span className="eyebrow">{moveEyebrow || slide.eyebrow || 'AUTHOR NOTE'}</span>
            <h2 className="study-slide-title">{slide.title}</h2>
            <p className="study-slide-move-note">{moveNote || slide.body}</p>
            {slide.takeaway && boardModuleComplete ? (
              <blockquote className="study-reader-takeaway"><span>BIG IDEA</span>{slide.takeaway}</blockquote>
            ) : null}
            <p className="study-slide-board-hint">
              {boardModuleComplete
                ? 'Board module finished — press Next for the rest of the chapter.'
                : canStepBoard
                  ? 'Author notes update after each move. Read · try a move · Next.'
                  : 'Board line finished — continue the chapter slides.'}
            </p>
          </article>
        ) : onPuzzle ? (
          <article className="study-slide-card study-slide-puzzle">
            <span className="eyebrow">{slide.eyebrow || 'PUZZLES'}</span>
            <h2 className="study-slide-title">{slide.title}</h2>
            <p className="study-slide-body">{slide.body}</p>
            {slide.takeaway ? (
              <blockquote className="study-reader-takeaway"><span>BIG IDEA</span>{slide.takeaway}</blockquote>
            ) : null}
            <button type="button" className="study-open-puzzles" onClick={onOpenPuzzles}>
              <Sparkles size={16} /> {puzzleModuleComplete ? 'Review chapter quizzes' : 'Open chapter puzzles'}
            </button>
            <p className="study-slide-board-hint">
              {puzzleModuleComplete
                ? `Quizzes cleared${puzzleSolveProgress ? ` (${puzzleSolveProgress})` : ''} — press Next to keep reading.`
                : `Solve the required chapter quizzes${puzzleSolveProgress ? ` (${puzzleSolveProgress})` : ''} — tips unlock on misses; the board stays with you.`}
            </p>
          </article>
        ) : (
          <article className="study-slide-card">
            <span className="eyebrow">{slide.eyebrow || 'READ'}</span>
            <h2 className="study-slide-title">{slide.title}</h2>
            <p className="study-slide-body">{slide.body}</p>
            {slide.takeaway ? (
              <blockquote className="study-reader-takeaway"><span>BIG IDEA</span>{slide.takeaway}</blockquote>
            ) : null}
            <small className="study-reader-hint">Read · Listen · Next slide — chapter ends after every slide</small>
          </article>
        )}

        {onBoard && canStepBoard && !boardModuleComplete ? (
          <button type="button" className="study-continue-reading" onClick={onContinueReading}>
            Continue reading (skip remaining moves)
          </button>
        ) : null}

        {onPuzzle && !puzzleModuleComplete ? (
          <button type="button" className="study-continue-reading" onClick={onContinuePuzzles}>
            {puzzleSolveProgress ? `Keep solving (${puzzleSolveProgress})` : 'Open quizzes to continue'}
          </button>
        ) : null}

        <div className="study-track-bar">
          <div className="track-nav">
            <button type="button" disabled={!canPrevChapter} onClick={onPrevChapter}>← Chapter</button>
            <span className="track-label">{chapterProgressLabel}</span>
            <button type="button" disabled={!canNextChapter} onClick={onNextChapter}>Chapter →</button>
          </div>
          <button
            type="button"
            className={studied ? 'study-complete done' : ''}
            onClick={onMarkStudied}
          >
            {studied ? 'Studied ★' : 'Mark studied'}
          </button>
        </div>
      </div>

      <div className="study-slides-dock">
        <div className="study-reader-actions">
          <button type="button" className="study-reader-back" onClick={onBack} disabled={slideIndex === 0 && !canStepBoard} aria-label="Previous">
            <ArrowLeft /><span>Back</span>
          </button>
          <button
            type="button"
            className={`study-reader-listen${voiceOn ? ' tool-active' : ''}`}
            onClick={() => onListen(spoken)}
            aria-label="Listen to this note"
            title="Listen to this note"
          >
            <AudioLines /><span>Listen</span>
          </button>
          <button
            type="button"
            className="study-reader-continue"
            onClick={puzzleLocked ? onOpenPuzzles : onNext}
          >
            <span>{continueLabel}</span>
            {!celebrate && !(atLast && !boardLockedDone && !puzzleLocked) ? <ArrowRight /> : null}
          </button>
        </div>
      </div>
    </div>
  )
}
