import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { isBefore } from '../testing/cardDrag'
import { renderBoardView } from '../testing/renderBoardView'

async function setup(width: number) {
  const view = await renderBoardView({ width })
  await view.loaded()
  const header = () =>
    within(
      screen
        .getAllByRole('banner', { hidden: true })
        .find((element) => !screen.getByTestId('app-bar').contains(element))!,
    )
  return {
    ...view,
    header,
    button: (name: string) => screen.getByRole('button', { name }),
    queryButton: (name: string | RegExp) =>
      screen.queryByRole('button', { name }),
    searchField: () => screen.getByRole('textbox', { name: 'Search cards' }),
    querySearchField: () =>
      screen.queryByRole('textbox', { name: 'Search cards' }),
    filterList: () =>
      within(screen.getByRole('dialog', { name: 'Filter by label' })),
  }
}

describe('compact and wide filter controls', () => {
  // tests.md: web-card-dnd-and-filter 11.3 Narrow window
  it('are buttons in the page header before Refresh at 700 px', async () => {
    const { header, button, queryButton, querySearchField } = await setup(700)

    const buttons = [
      header().getByRole('button', { name: 'Search cards' }),
      header().getByRole('button', { name: 'Filter by label' }),
      header().getByRole('button', { name: 'Refresh' }),
      header().getByRole('button', { name: 'Board actions' }),
    ]
    for (const [index, next] of buttons.slice(1).entries()) {
      expect(isBefore(buttons[index]!, next)).toBe(true)
    }
    expect(button('Search cards')).toBe(buttons[0])
    expect(button('Filter by label')).toBe(buttons[1])
    expect(querySearchField()).toBeNull()
    expect(queryButton(/^Labels/)).toBeNull()
  })

  // tests.md: web-card-dnd-and-filter 11.3 Just below the limit
  it('are compact at 833 px', async () => {
    const { header, queryButton, querySearchField } = await setup(833)

    expect(
      header().getByRole('button', { name: 'Search cards' }),
    ).toBeInTheDocument()
    expect(
      header().getByRole('button', { name: 'Filter by label' }),
    ).toBeInTheDocument()
    expect(querySearchField()).toBeNull()
    expect(queryButton(/^Labels/)).toBeNull()
  })

  // tests.md: web-card-dnd-and-filter 11.3 At the limit
  it('are wide at 834 px', async () => {
    const { header, queryButton } = await setup(834)

    expect(
      header().getByRole('textbox', { name: 'Search cards' }),
    ).toBeInTheDocument()
    expect(header().getByRole('button', { name: 'Labels' })).toBeInTheDocument()
    expect(queryButton('Search cards')).toBeNull()
    expect(queryButton(/^Filter by label/)).toBeNull()
  })

  // tests.md: web-card-dnd-and-filter 11.3 Labels in a narrow window
  it('open the labels in the sheet and show removable chips at 700 px', async () => {
    const { user, button, filterList } = await setup(700)

    await user.click(button('Filter by label'))
    await user.click(filterList().getByRole('checkbox', { name: 'api' }))

    expect(
      filterList().getByRole('button', { name: 'Show 6 cards' }),
    ).toBeInTheDocument()
    const removeApi = screen.getByRole('button', {
      name: 'Remove “api” from the filter',
      // The open sheet hides the board from assistive technology.
      hidden: true,
    })
    expect(isBefore(removeApi, screen.getByTestId('filter-result'))).toBe(true)
  })

  // tests.md: web-card-dnd-and-filter 11.3 Window gets narrower with a filter
  it('keep the text and the labels when the window shrinks from 1440 to 700 px', async () => {
    const {
      user,
      header,
      button,
      searchField,
      filterList,
      shownCards,
      setWidth,
    } = await setup(1440)
    await user.type(searchField(), 'token')
    await user.click(button('Labels'))
    await user.click(filterList().getByRole('checkbox', { name: 'api' }))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(shownCards()).toEqual([127, 109])

    setWidth(700)

    expect(
      header().getByRole('button', {
        name: 'Filter by label, 1 label selected',
      }),
    ).toBeInTheDocument()
    expect(searchField()).toHaveValue('token')
    expect(header().queryByRole('textbox', { name: 'Search cards' })).toBeNull()
    expect(isBefore(searchField(), screen.getByTestId('filter-result'))).toBe(
      true,
    )
    expect(shownCards()).toEqual([127, 109])
  })
})
