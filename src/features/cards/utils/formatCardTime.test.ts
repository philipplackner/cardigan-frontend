import { describe, expect, it } from 'vitest'
import { formatCardTime } from './formatCardTime'

// Local times: every test runs in Europe/Berlin (vitest.config.ts).
const local = (
  year: number,
  month: number,
  day: number,
  hours: number,
  minutes: number,
) => new Date(year, month - 1, day, hours, minutes)

describe('formatCardTime', () => {
  const now = local(2026, 11, 30, 12, 0)

  // tests.md: web-card-detail-ui C01
  it.each([
    ['2026-10-12T12:03:00Z', 'Oct 12, 2026, 14:03'],
    ['2026-09-05T06:07:00Z', 'Sep 5, 2026, 08:07'],
    ['2026-05-01T22:00:00Z', 'May 2, 2026, 00:00'],
  ])('formats %s in full as %s', (time, expected) => {
    expect(formatCardTime(new Date(time), now)).toBe(expected)
  })

  // tests.md: web-card-detail-ui C02
  it('takes the calendar day from the local time zone, not UTC', () => {
    expect(formatCardTime(new Date('2026-11-29T23:30:00Z'), now)).toBe(
      'today, 00:30',
    )
  })

  // tests.md: web-card-detail-ui C03
  it.each([
    [local(2026, 11, 30, 0, 0), 'today, 00:00'],
    [local(2026, 11, 29, 23, 59), 'yesterday, 23:59'],
    [local(2026, 11, 29, 0, 0), 'yesterday, 00:00'],
    [local(2026, 11, 28, 23, 59), 'Nov 28, 2026, 23:59'],
  ])('compares calendar dates at midnight: %s is %s', (time, expected) => {
    expect(formatCardTime(time, local(2026, 11, 30, 0, 5))).toBe(expected)
  })

  // tests.md: web-card-detail-ui C04
  it('finds yesterday across the 23-hour spring-forward day', () => {
    expect(
      formatCardTime(local(2026, 3, 29, 0, 30), local(2026, 3, 30, 0, 10)),
    ).toBe('yesterday, 00:30')
  })

  // tests.md: web-card-detail-ui C05
  it('finds yesterday across a year boundary', () => {
    expect(
      formatCardTime(local(2026, 12, 31, 23, 50), local(2027, 1, 1, 0, 30)),
    ).toBe('yesterday, 23:50')
  })

  // tests.md: web-card-detail-ui C06
  it.each([
    [local(2025, 11, 30, 10, 0), 'Nov 30, 2025, 10:00'],
    [local(2026, 12, 1, 9, 0), 'Dec 1, 2026, 09:00'],
    [local(2027, 11, 30, 10, 0), 'Nov 30, 2027, 10:00'],
  ])(
    'uses the full date for other years and future days: %s is %s',
    (time, expected) => {
      expect(formatCardTime(time, now)).toBe(expected)
    },
  )

  // tests.md: web-card-detail-ui C43
  it.each([
    [1, 'Jan'],
    [2, 'Feb'],
    [3, 'Mar'],
    [4, 'Apr'],
    [5, 'May'],
    [6, 'Jun'],
    [7, 'Jul'],
    [8, 'Aug'],
    [9, 'Sep'],
    [10, 'Oct'],
    [11, 'Nov'],
    [12, 'Dec'],
  ])('abbreviates month %i as %s', (month, abbreviation) => {
    expect(
      formatCardTime(local(2026, month, 10, 12, 0), local(2027, 6, 15, 12, 0)),
    ).toBe(`${abbreviation} 10, 2026, 12:00`)
  })
})
