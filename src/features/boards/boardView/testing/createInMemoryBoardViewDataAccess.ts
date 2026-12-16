import { checkText } from '@/core/utils/text'
import { CARD_TITLE_MAX } from '@/core/utils/cardText'
import type { InMemoryBoardsDataAccess } from '../../testing/createInMemoryBoardsDataAccess'
import {
  BoardViewError,
  type BoardColumn,
  type BoardDetail,
  type BoardViewDataAccess,
  type BoardViewErrorKind,
  type BoardViewFieldError,
} from '../types'
import { COLUMN_NAME_MAX } from '../utils/limits'
import {
  CARDIGAN_BOARD_ID,
  DEFAULT_COLUMN_NAMES,
  cardiganColumns,
} from './sampleBoardContent'

export type BoardViewMethod = keyof BoardViewDataAccess

type InMemoryOptions = {
  /** Delay before every call resolves, for the preview page. */
  delayMs?: number
}

/**
 * A `BoardViewDataAccess` for tests and the preview page that keeps columns and cards in memory and
 * behaves like the backend: dense positions, `outOfRange` for moves past the ends, all cards of both
 * columns in the response of a card move, `notFound` for unknown IDs and field errors for invalid
 * names. It shares its boards with an in-memory `BoardsDataAccess`, so a card added here raises the
 * board list's card count, and a board renamed or deleted there shows here.
 */
export type InMemoryBoardViewDataAccess = BoardViewDataAccess & {
  /**
   * The next call of `method` rejects with `error` without changing anything. Several calls of
   * `failNext` and `applyThenFailNext` prepare several calls of `method` in a row.
   */
  failNext(method: BoardViewMethod, error: BoardViewErrorKind): void
  /** The next call of `method` is applied and then rejects with `other`, like a lost response. */
  applyThenFailNext(method: BoardViewMethod): void
  /**
   * The next call of `method` waits until the returned function is called. Can be called several
   * times to hold several calls in a row.
   */
  holdNext(method: BoardViewMethod): () => void
  /** The arguments of every call of `method` so far, including failed and held ones. */
  calls<M extends BoardViewMethod>(
    method: M,
  ): Parameters<BoardViewDataAccess[M]>[]
  /**
   * Changes the stored columns as another device would. The returned array order becomes the column
   * order, and each column's card order its card order.
   */
  changeBoard(
    boardId: string,
    update: (columns: BoardColumn[]) => BoardColumn[],
  ): void
}

type StoredContent = { columns: BoardColumn[]; nextCardNumber: number }

type PreparedOutcome =
  { type: 'fail'; error: BoardViewErrorKind } | { type: 'loseResponse' }

type RecordedCalls = {
  [M in BoardViewMethod]: Parameters<BoardViewDataAccess[M]>[]
}

const notFound = () => new BoardViewError({ kind: 'notFound' })

const copyColumns = (columns: readonly BoardColumn[]): BoardColumn[] =>
  columns.map((column) => ({
    ...column,
    cards: column.cards.map((card) => ({
      ...card,
      labels: card.labels.map((label) => ({ ...label })),
    })),
  }))

// Dense positions follow the array order (`domain-ordering`).
const renumber = (columns: readonly BoardColumn[]): BoardColumn[] =>
  columns.map((column, position) => ({
    ...column,
    position,
    cards: column.cards.map((card, cardPosition) => ({
      ...card,
      position: cardPosition,
    })),
  }))

const countCards = (columns: readonly BoardColumn[]) =>
  columns.reduce((sum, column) => sum + column.cards.length, 0)

function fieldError(
  field: BoardViewFieldError['field'],
  value: string,
  max: number,
): { value: string; error: BoardViewFieldError | null } {
  const check = checkText(value, { kind: 'singleLine', max })
  const error: BoardViewFieldError | null =
    check.error === null
      ? null
      : check.error === 'EMPTY'
        ? { field, code: 'REQUIRED' }
        : check.error === 'TOO_LONG'
          ? { field, code: 'TOO_LONG', max }
          : { field, code: check.error }
  return { value: check.value, error }
}

export function createInMemoryBoardViewDataAccess(
  boards: InMemoryBoardsDataAccess,
  { delayMs = 0 }: InMemoryOptions = {},
): InMemoryBoardViewDataAccess {
  const contents = new Map<string, StoredContent>()
  const outcomes = new Map<BoardViewMethod, PreparedOutcome[]>()
  const holds = new Map<BoardViewMethod, Promise<void>[]>()
  const calls: RecordedCalls = {
    loadBoard: [],
    createColumn: [],
    renameColumn: [],
    moveColumn: [],
    deleteColumn: [],
    createCard: [],
    moveCard: [],
  }
  let nextId = 1

  const newId = (prefix: string) =>
    `${prefix}-0000-4000-8000-${String(nextId++).padStart(12, '0')}`

  // Matches the card count the board list shows.
  function seedFor(boardId: string, cardCount: number): StoredContent {
    if (boardId === CARDIGAN_BOARD_ID) {
      const columns = copyColumns(cardiganColumns)
      const numbers = columns.flatMap((column) =>
        column.cards.map((card) => card.number),
      )
      return { columns, nextCardNumber: Math.max(...numbers) + 1 }
    }
    const columns = DEFAULT_COLUMN_NAMES.map((name): BoardColumn => ({
      id: newId('50000000'),
      name,
      position: 0,
      cards: [],
    }))
    for (let number = 1; number <= cardCount; number++) {
      columns[(number - 1) % columns.length]?.cards.push({
        id: newId('60000000'),
        number,
        title: `Card ${number}`,
        description: '',
        position: 0,
        labels: [],
      })
    }
    return { columns: renumber(columns), nextCardNumber: cardCount + 1 }
  }

  function contentOf(boardId: string) {
    const board = boards.stored(boardId)
    if (!board) throw notFound()
    let content = contents.get(boardId)
    if (!content) {
      content = seedFor(boardId, board.cardCount)
      contents.set(boardId, content)
    }
    return { board, content }
  }

  function save(boardId: string, content: StoredContent) {
    contents.set(boardId, content)
    boards.touch(boardId, countCards(content.columns))
  }

  function columnOf(content: StoredContent, columnId: string) {
    const column = content.columns.find(
      (candidate) => candidate.id === columnId,
    )
    if (!column) throw notFound()
    return column
  }

  function prepare(method: BoardViewMethod, outcome: PreparedOutcome) {
    outcomes.set(method, [...(outcomes.get(method) ?? []), outcome])
  }

  // An outcome prepared during a hold goes to the held call.
  async function start(method: BoardViewMethod) {
    const hold = holds.get(method)?.shift()
    const prepared = outcomes.get(method)?.shift()
    if (hold) await hold
    const outcome = prepared ?? outcomes.get(method)?.shift()
    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs))
    }
    if (outcome?.type === 'fail') throw new BoardViewError(outcome.error)
    return <T>(result: T): T => {
      if (outcome) throw new BoardViewError({ kind: 'other' })
      return result
    }
  }

  return {
    failNext(method, error) {
      prepare(method, { type: 'fail', error })
    },
    applyThenFailNext(method) {
      prepare(method, { type: 'loseResponse' })
    },
    holdNext(method) {
      let release!: () => void
      const hold = new Promise<void>((resolve) => (release = resolve))
      holds.set(method, [...(holds.get(method) ?? []), hold])
      return () => release()
    },
    calls: (method) => [...calls[method]],
    changeBoard(boardId, update) {
      const { content } = contentOf(boardId)
      save(boardId, {
        ...content,
        columns: renumber(update(copyColumns(content.columns))),
      })
    },

    async loadBoard(boardId): Promise<BoardDetail> {
      calls.loadBoard.push([boardId])
      const finish = await start('loadBoard')
      const { board, content } = contentOf(boardId)
      return finish({
        id: board.id,
        name: board.name,
        key: board.key,
        columns: copyColumns(content.columns),
      })
    },

    async createColumn(boardId, name) {
      calls.createColumn.push([boardId, name])
      const finish = await start('createColumn')
      const { content } = contentOf(boardId)
      const checked = fieldError('name', name, COLUMN_NAME_MAX)
      if (checked.error) {
        throw new BoardViewError({ kind: 'invalid', fields: [checked.error] })
      }
      const column: BoardColumn = {
        id: newId('50000000'),
        name: checked.value,
        position: content.columns.length,
        cards: [],
      }
      save(boardId, { ...content, columns: [...content.columns, column] })
      return finish({
        id: column.id,
        name: column.name,
        position: column.position,
      })
    },

    async renameColumn(boardId, columnId, name) {
      calls.renameColumn.push([boardId, columnId, name])
      const finish = await start('renameColumn')
      const { content } = contentOf(boardId)
      const column = columnOf(content, columnId)
      const checked = fieldError('name', name, COLUMN_NAME_MAX)
      if (checked.error) {
        throw new BoardViewError({ kind: 'invalid', fields: [checked.error] })
      }
      save(boardId, {
        ...content,
        columns: content.columns.map((candidate) =>
          candidate.id === columnId
            ? { ...candidate, name: checked.value }
            : candidate,
        ),
      })
      return finish({
        id: column.id,
        name: checked.value,
        position: column.position,
      })
    },

    async moveColumn(boardId, columnId, position) {
      calls.moveColumn.push([boardId, columnId, position])
      const finish = await start('moveColumn')
      const { content } = contentOf(boardId)
      const column = columnOf(content, columnId)
      if (
        !Number.isInteger(position) ||
        position < 0 ||
        position >= content.columns.length
      ) {
        throw new BoardViewError({ kind: 'outOfRange' })
      }
      const others = content.columns.filter(
        (candidate) => candidate.id !== columnId,
      )
      const columns = renumber([
        ...others.slice(0, position),
        column,
        ...others.slice(position),
      ])
      save(boardId, { ...content, columns })
      return finish(
        columns.map(({ id, position: newPosition }) => ({
          id,
          position: newPosition,
        })),
      )
    },

    async deleteColumn(boardId, columnId) {
      calls.deleteColumn.push([boardId, columnId])
      const finish = await start('deleteColumn')
      const { content } = contentOf(boardId)
      columnOf(content, columnId)
      save(boardId, {
        ...content,
        columns: renumber(
          content.columns.filter((candidate) => candidate.id !== columnId),
        ),
      })
      finish(undefined)
    },

    async createCard(boardId, columnId, title) {
      calls.createCard.push([boardId, columnId, title])
      const finish = await start('createCard')
      const { content } = contentOf(boardId)
      const column = columnOf(content, columnId)
      const checked = fieldError('title', title, CARD_TITLE_MAX)
      if (checked.error) {
        throw new BoardViewError({ kind: 'invalid', fields: [checked.error] })
      }
      const card = {
        id: newId('60000000'),
        number: content.nextCardNumber,
        title: checked.value,
        description: '',
        position: column.cards.length,
        labels: [],
      }
      save(boardId, {
        nextCardNumber: content.nextCardNumber + 1,
        columns: content.columns.map((candidate) =>
          candidate.id === columnId
            ? { ...candidate, cards: [...candidate.cards, card] }
            : candidate,
        ),
      })
      return finish({ ...card, labels: [] })
    },

    async moveCard(boardId, cardId, columnId, position) {
      calls.moveCard.push([boardId, cardId, columnId, position])
      const finish = await start('moveCard')
      const { content } = contentOf(boardId)
      const source = content.columns.find((candidate) =>
        candidate.cards.some((card) => card.id === cardId),
      )
      const card = source?.cards.find((candidate) => candidate.id === cardId)
      if (!source || !card) throw notFound()
      const others = columnOf(content, columnId).cards.filter(
        (candidate) => candidate.id !== cardId,
      )
      if (
        !Number.isInteger(position) ||
        position < 0 ||
        position > others.length
      ) {
        throw new BoardViewError({ kind: 'outOfRange' })
      }
      const columns = renumber(
        content.columns.map((candidate) =>
          candidate.id === columnId
            ? {
                ...candidate,
                cards: [
                  ...others.slice(0, position),
                  card,
                  ...others.slice(position),
                ],
              }
            : {
                ...candidate,
                cards: candidate.cards.filter((entry) => entry.id !== cardId),
              },
        ),
      )
      save(boardId, { ...content, columns })
      return finish(
        copyColumns(columns)
          .filter((column) => [source.id, columnId].includes(column.id))
          .flatMap((column) =>
            column.cards.map((entry) => ({ ...entry, columnId: column.id })),
          ),
      )
    },
  }
}
