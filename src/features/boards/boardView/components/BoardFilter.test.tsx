import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { labelListWith, renderBoardView } from '../testing/renderBoardView'

type Options = Parameters<typeof renderBoardView>[0]

async function setup(options?: Options) {
  const view = await renderBoardView(options)
  await view.loaded()
  const menuButton = (column: string) =>
    view
      .content()
      .getByRole('button', { name: `Actions for column “${column}”` })
  const pickFromMenu = async (column: string, item: string) => {
    await view.user.click(menuButton(column))
    const menu = within(await screen.findByRole('menu'))
    await view.user.click(menu.getByRole('menuitem', { name: item }))
  }
  const labelList = () =>
    within(screen.getByRole('dialog', { name: 'Filter by label' }))
  return { ...view, menuButton, pickFromMenu, labelList }
}

describe('focus while filtered', () => {
  // tests.md: web-card-dnd-and-filter C35
  it('moves to the previous column’s menu after the last column was deleted', async () => {
    const { user, content, menuButton, pickFromMenu } = await setup({
      filter: { text: 'token' },
    })
    await pickFromMenu('Done', 'Delete column')
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Delete column and 3 cards',
      }),
    )

    await waitFor(() => expect(menuButton('Review')).toHaveFocus())
    expect(content().queryByRole('region', { name: 'Done' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Clear filters' }))

    expect(
      await content().findByRole('button', { name: 'Add column' }),
    ).not.toHaveFocus()
  })
})

describe('loading the labels again', () => {
  // tests.md: web-card-dnd-and-filter C36
  it('happens with Try again after a failed first load', async () => {
    const onReload = vi.fn()
    const { user, content, loaded } = await renderBoardView({
      labelList: labelListWith({ onReload }),
      prepare: ({ boardView }) =>
        boardView.failNext('loadBoard', { kind: 'other' }),
    })

    await user.click(
      await content().findByRole('button', { name: 'Try again' }),
    )
    await loaded()

    expect(onReload).toHaveBeenCalledTimes(1)
  })

  // tests.md: web-card-dnd-and-filter C36
  it('doesn’t happen with the background load after a failed move, only with Refresh', async () => {
    const onReload = vi.fn()
    const { user, boardView, pickFromMenu, refreshButton } = await setup({
      labelList: labelListWith({ onReload }),
    })
    boardView.failNext('moveColumn', { kind: 'other' })

    await pickFromMenu('To do', 'Move right')
    await waitFor(() => expect(boardView.calls('loadBoard')).toHaveLength(2))
    await waitFor(() =>
      expect(refreshButton()).not.toHaveAttribute('aria-busy', 'true'),
    )
    expect(onReload).not.toHaveBeenCalled()

    await user.click(refreshButton())
    expect(onReload).toHaveBeenCalledTimes(1)
  })
})

describe('label filter', () => {
  // tests.md: web-card-dnd-and-filter C38
  it('starts with an empty “Find a label” every time', async () => {
    const { user, labelList } = await setup()
    const open = () =>
      user.click(screen.getByRole('button', { name: 'Labels' }))
    const field = () =>
      labelList().getByRole('textbox', { name: 'Find a label' })
    await open()
    await user.type(field(), 'zzz')
    expect(labelList().queryAllByRole('checkbox')).toHaveLength(0)

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await open()

    expect(field()).toHaveValue('')
    expect(labelList().getAllByRole('checkbox')).toHaveLength(7)
  })

  // tests.md: web-card-dnd-and-filter C39
  it('survives a change from desktop to phone', async () => {
    const { user, appBar, shownCards, labelList, setPhone } = await setup()
    await user.type(
      screen.getByRole('textbox', { name: 'Search cards' }),
      'token',
    )
    await user.click(screen.getByRole('button', { name: 'Labels' }))
    await user.click(labelList().getByRole('checkbox', { name: 'api' }))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(shownCards()).toEqual([127, 109])

    setPhone(true)

    expect(
      screen
        .getAllByRole('textbox', { name: 'Search cards' })
        .map((field) => (field as HTMLInputElement).value),
    ).toEqual(['token'])
    expect(
      appBar().getByRole('button', {
        name: 'Filter by label, 1 label selected',
      }),
    ).toBeInTheDocument()
    expect(shownCards()).toEqual([127, 109])
  })
})
