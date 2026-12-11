import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PLAY_TIME,
  clockTime,
  compareSessions,
  defaultPlayTime,
  deriveLedger,
  isClockTime,
  playTimeProblem,
  unsettledPastSessions,
} from './index'
import { aGroup } from './testing/groupBuilder'

describe('Giờ chơi hợp lệ', () => {
  it('giờ 00–23, phút 00/15/30/45', () => {
    for (const ok of ['00:00', '06:15', '18:30', '23:45']) expect(isClockTime(ok)).toBe(true)
    for (const bad of ['24:00', '18:10', '8:30', '18:3', '18:30:00', '', 'ab:cd']) expect(isClockTime(bad)).toBe(false)
  })

  it('giờ kết thúc phải sau giờ bắt đầu, trong cùng ngày', () => {
    expect(playTimeProblem({ start: '18:30', end: '20:30' })).toBeNull()
    expect(playTimeProblem({ start: '18:30', end: '18:45' })).toBeNull()
    expect(playTimeProblem({ start: '18:30', end: '18:30' })).toBe('endNotAfterStart')
    expect(playTimeProblem({ start: '20:00', end: '09:00' })).toBe('endNotAfterStart')
    expect(playTimeProblem({ start: '18:20', end: '20:30' })).toBe('invalidTime')
    expect(playTimeProblem({ start: '18:30', end: '24:00' })).toBe('invalidTime')
  })

  it('ghép giờ và phút thành HH:mm', () => {
    expect(clockTime(7, 0)).toBe('07:00')
    expect(clockTime(18, 45)).toBe('18:45')
  })
})

describe('Giờ chơi mặc định cho Buổi chơi mới', () => {
  it('Nhóm chưa có Buổi chơi nào trước ngày đó thì là 18:30–20:30', () => {
    const { sessions } = aGroup().session({ date: '2026-01-10', playTime: { start: '07:00', end: '09:00' } }).build()
    expect(DEFAULT_PLAY_TIME).toEqual({ start: '18:30', end: '20:30' })
    expect(defaultPlayTime([], '2026-01-10')).toEqual(DEFAULT_PLAY_TIME)
    expect(defaultPlayTime(sessions, '2026-01-10')).toEqual(DEFAULT_PLAY_TIME)
  })

  it('lấy Giờ chơi của Buổi chơi gần nhất trước ngày đó', () => {
    const { sessions } = aGroup()
      .session({ date: '2026-01-20', playTime: { start: '19:00', end: '21:00' } })
      .session({ date: '2026-01-05', playTime: { start: '06:00', end: '08:00' } })
      .session({ date: '2026-01-12', playTime: { start: '17:45', end: '19:15' } })
      .build()

    expect(defaultPlayTime(sessions, '2026-01-13')).toEqual({ start: '17:45', end: '19:15' })
    expect(defaultPlayTime(sessions, '2026-01-12')).toEqual({ start: '06:00', end: '08:00' })
    expect(defaultPlayTime(sessions, '2026-02-01')).toEqual({ start: '19:00', end: '21:00' })
  })

  it('ngày gần nhất có hai Buổi chơi thì lấy Buổi chơi tạo sau (như Tiền sân)', () => {
    const { sessions } = aGroup()
      .session({ date: '2026-01-10', playTime: { start: '20:00', end: '22:00' }, createdAt: 2_000 })
      .session({ date: '2026-01-10', playTime: { start: '07:00', end: '09:00' }, createdAt: 1_000 })
      .build()

    expect(defaultPlayTime(sessions, '2026-01-11')).toEqual({ start: '20:00', end: '22:00' })
  })
})

describe('Thứ tự Buổi chơi cùng ngày', () => {
  const group = aGroup()
    .session({ id: 'toi', date: '2026-01-10', playTime: { start: '19:00', end: '21:00' }, createdAt: 1_000 })
    .session({ id: 'sang', date: '2026-01-10', playTime: { start: '06:00', end: '08:00' }, createdAt: 2_000 })
    .session({ id: 'truoc', date: '2026-01-09', playTime: { start: '20:00', end: '22:00' }, createdAt: 3_000 })
    .build()

  it('xếp theo ngày, cùng ngày theo giờ bắt đầu, không theo thời điểm tạo', () => {
    expect([...group.sessions].sort(compareSessions).map((s) => s.id)).toEqual(['truoc', 'sang', 'toi'])
  })

  it('cùng ngày, cùng giờ bắt đầu thì theo thời điểm tạo', () => {
    const { sessions } = aGroup()
      .session({ id: 'b', date: '2026-01-10', createdAt: 2_000 })
      .session({ id: 'a', date: '2026-01-10', createdAt: 1_000 })
      .build()
    expect([...sessions].sort(compareSessions).map((s) => s.id)).toEqual(['a', 'b'])
  })

  it('Buổi chơi Chưa chốt cầu quá hạn cũng xếp theo giờ bắt đầu', () => {
    const ledger = deriveLedger(group, '2026-01-31')
    expect(unsettledPastSessions(ledger).map((s) => s.sessionId)).toEqual(['truoc', 'sang', 'toi'])
  })

  it('Giờ chơi không đổi thứ tự dòng sổ (ADR 0003) hay số tiền', () => {
    const withTimes = aGroup()
      .session({ id: 'x', date: '2026-01-10', courtFee: 200_000, playTime: { start: '20:00', end: '22:00' }, createdAt: 1_000 })
      .session({ id: 'y', date: '2026-01-10', courtFee: 300_000, playTime: { start: '06:00', end: '07:00' }, createdAt: 2_000 })
      .build()
    const withoutTimes = aGroup()
      .session({ id: 'x', date: '2026-01-10', courtFee: 200_000, createdAt: 1_000 })
      .session({ id: 'y', date: '2026-01-10', courtFee: 300_000, createdAt: 2_000 })
      .build()
    const a = deriveLedger(withTimes, '2026-01-31')
    const b = deriveLedger(withoutTimes, '2026-01-31')
    expect(a.fund.entries).toEqual(b.fund.entries)
    expect(a.fund.balance).toBe(b.fund.balance)
  })
})
