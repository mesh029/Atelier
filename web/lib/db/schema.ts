import { sql } from 'drizzle-orm'
import { boolean, integer, jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core'

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').notNull().default(false),
  image: text('image'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expiresAt').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('accountId').notNull(),
  providerId: text('providerId').notNull(),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: timestamp('accessTokenExpiresAt'),
  refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expiresAt').notNull(),
  createdAt: timestamp('createdAt').defaultNow(),
  updatedAt: timestamp('updatedAt').defaultNow(),
})

export const chessProgress = pgTable('chess_progress', {
  userId: text('userId').primaryKey(),
  completedLessons: integer('completedLessons').notNull().default(0),
  accuracy: integer('accuracy').notNull().default(0),
  attempts: integer('attempts').notNull().default(0),
  correctMoves: integer('correctMoves').notNull().default(0),
  solvedExercises: integer('solvedExercises').notNull().default(0),
  completedChapters: text('completedChapters').array().notNull().default(sql`ARRAY[]::text[]`),
  completedLessonIds: text('completedLessonIds').array().notNull().default(sql`ARRAY[]::text[]`),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const books = pgTable('books', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  sourceFilename: text('sourceFilename').notNull(),
  status: text('status').notNull().default('uploaded'),
  error: text('error'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const bookPages = pgTable('book_pages', {
  id: text('id').primaryKey(),
  bookId: text('bookId').notNull().references(() => books.id, { onDelete: 'cascade' }),
  pageNumber: integer('pageNumber').notNull(),
  text: text('text').notNull().default(''),
  imagePath: text('imagePath'),
  headingGuess: text('headingGuess'),
  diagramFen: text('diagramFen'),
  diagramConfidence: integer('diagramConfidence').notNull().default(0),
  diagramStatus: text('diagramStatus').notNull().default('none'),
})

export const chapters = pgTable('chapters', {
  id: text('id').primaryKey(),
  bookId: text('bookId').notNull().references(() => books.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  startPage: integer('startPage').notNull(),
  endPage: integer('endPage').notNull(),
  sortOrder: integer('sortOrder').notNull().default(0),
})

export const lessons = pgTable('lessons', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
  bookId: text('bookId'),
  chapterId: text('chapterId'),
  title: text('title').notNull(),
  subtitle: text('subtitle').notNull().default(''),
  copy: text('copy').notNull().default(''),
  takeaway: text('takeaway').notNull().default(''),
  startFen: text('startFen').notNull(),
  pageStart: integer('pageStart'),
  pageEnd: integer('pageEnd'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

export const studyNodes = pgTable('study_nodes', {
  id: text('id').primaryKey(),
  lessonId: text('lessonId').notNull().references(() => lessons.id, { onDelete: 'cascade' }),
  parentId: text('parentId'),
  san: text('san'),
  fromSquare: text('fromSquare'),
  toSquare: text('toSquare'),
  fen: text('fen').notNull(),
  isMainline: boolean('isMainline').notNull().default(false),
  comment: text('comment').notNull().default(''),
  arrows: jsonb('arrows').notNull().default([]),
  marks: jsonb('marks').notNull().default([]),
  notes: jsonb('notes').notNull().default([]),
  sortOrder: integer('sortOrder').notNull().default(0),
})

export const puzzles = pgTable('puzzles', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
  lessonId: text('lessonId'),
  fen: text('fen').notNull(),
  solution: jsonb('solution').notNull().default([]),
  prompt: text('prompt').notNull(),
  verified: boolean('verified').notNull().default(false),
  origin: text('origin').notNull(),
})

export const attempts = pgTable('attempts', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
  lessonId: text('lessonId'),
  puzzleId: text('puzzleId'),
  san: text('san').notNull(),
  correct: boolean('correct').notNull(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

export const jobs = pgTable('jobs', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull(),
  payload: jsonb('payload').notNull().default({}),
  status: text('status').notNull().default('queued'),
  error: text('error'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const researchCache = pgTable('research_cache', {
  fenKey: text('fenKey').primaryKey(),
  explorer: jsonb('explorer'),
  engine: jsonb('engine'),
  explanation: text('explanation'),
  expiresAt: timestamp('expiresAt').notNull(),
})

export const lichessLinks = pgTable('lichess_links', {
  userId: text('userId').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
  username: text('username').notNull(),
  accessToken: text('accessToken'),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const importedGames = pgTable('imported_games', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
  lessonId: text('lessonId'),
  source: text('source').notNull(),
  externalId: text('externalId'),
  title: text('title').notNull(),
  opening: text('opening'),
  eco: text('eco'),
  result: text('result'),
  playedAt: timestamp('playedAt'),
  pgn: text('pgn').notNull(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})
