import { describe, expect, it } from 'vitest'
import { defaultCourtFee, deriveLedger, shareMessage, unsettledPastSessions, type GroupData, type SessionResult } from './index'
import { absentCounted, absentNotCounted, aGroup, present } from './testing/groupBuilder'

const ASOF = '2026-12-31'

function sessionOf(group: GroupData, sessionId: string, asOf = ASOF): SessionResult {
  const result = deriveLedger(group, asOf).sessions[sessionId]
  if (!result) throw new Error(`Không có Buổi chơi ${sessionId}`)
  return result
}

function shareOf(result: SessionResult, playerId: string) {
  const line = result.shares.find((s) => s.playerId === playerId)
  if (!line) throw new Error(`Không có ${playerId} trong Buổi chơi ${result.sessionId}`)
  return line
}

/** Nhóm có Kho cầu 12 quả, Giá bình quân 20.000đ. */
const withShuttles = () => aGroup({ date: '2026-01-01', shuttleCount: 12, shuttleValue: 240_000 })

describe('Buổi chơi: Mẫu số chia và Phần chia', () => {
  describe('trạng thái Người tham gia', () => {
    const group = withShuttles()
      .member('An', '2026-01')
      .member('Bình', '2026-01')
      .member('Cường', '2026-01')
      .player('Dũng')
      .player('Em')
      .player('Phúc')
      .session({
        id: 's1',
        date: '2026-01-10',
        courtFee: 300_000,
        shuttlesUsed: 6,
        sharedCosts: [{ description: 'Nước', amount: 60_000 }],
        participants: [
          present('An'),
          absentCounted('Bình'),
          absentNotCounted('Cường'),
          present('Dũng'),
          absentCounted('Em'),
          absentNotCounted('Phúc'),
        ],
      })
      .build()

    it('Mẫu số chia gồm người có mặt, Thành viên cố định và Khách Vắng, tính', () => {
      const result = sessionOf(group, 's1')

      expect(result.splitCount).toBe(4)
      expect(result.courtFee).toBe(300_000)
      expect(result.shuttlesUsed).toBe(6)
      expect(result.unitCost).toBe(20_000)
      expect(result.shuttleCost).toBe(120_000)
      expect(result.sharedCostTotal).toBe(60_000)
      expect(result.totalCost).toBe(480_000)
      expect(result.baseShare).toBe(120_000)
      expect(result.unsettled).toBe(false)
      expect(result.warnings).toEqual([])
    })

    it('Phần chia từng người kèm tư cách và ai gánh; Vắng, miễn có Phần chia 0', () => {
      const result = sessionOf(group, 's1')

      expect(result.shares.map((s) => [s.playerId, s.role, s.bearer, s.status, s.inSplitCount, s.share])).toEqual([
        ['An', 'member', 'fund', 'present', true, 120_000],
        ['Bình', 'member', 'fund', 'absentCounted', true, 120_000],
        ['Cường', 'member', 'fund', 'absentNotCounted', false, 0],
        ['Dũng', 'guest', 'self', 'present', true, 120_000],
        ['Em', 'guest', 'self', 'absentCounted', true, 120_000],
        ['Phúc', 'guest', 'self', 'absentNotCounted', false, 0],
      ])
    })

    it('tư cách lấy theo tháng của ngày Buổi chơi: sau khi Rời nhóm thì là Khách', () => {
      const builder = aGroup()
        .member('An', '2026-01', '2026-01')
        .session({ id: 'thang1', date: '2026-01-31', courtFee: 100_000, shuttlesUsed: 0, participants: [present('An')] })
        .session({ id: 'thang2', date: '2026-02-01', courtFee: 100_000, shuttlesUsed: 0, participants: [present('An')] })
      const group = builder.build()

      expect(shareOf(sessionOf(group, 'thang1'), 'An')).toMatchObject({ role: 'member', bearer: 'fund' })
      expect(shareOf(sessionOf(group, 'thang2'), 'An')).toMatchObject({ role: 'guest', bearer: 'self' })
    })

    it('giữ cờ đã trả của từng Người tham gia', () => {
      const group = aGroup()
        .player('Dũng')
        .player('Em')
        .session({
          id: 's1',
          date: '2026-01-10',
          courtFee: 100_000,
          shuttlesUsed: 0,
          participants: [present('Dũng', { paid: true }), present('Em')],
        })
        .build()
      const result = sessionOf(group, 's1')

      expect(shareOf(result, 'Dũng').paid).toBe(true)
      expect(shareOf(result, 'Em').paid).toBe(false)
    })
  })

  describe('làm tròn lên 1.000đ', () => {
    it('Phần chia lẻ được làm tròn lên, không làm tròn xuống', () => {
      const group = aGroup()
        .session({
          id: 's1',
          date: '2026-01-10',
          courtFee: 100_000,
          shuttlesUsed: 0,
          participants: [present('A'), present('B'), present('C')],
        })
        .build()
      const result = sessionOf(group, 's1')

      expect(result.baseShare).toBe(34_000)
      expect(result.shares.map((s) => s.share)).toEqual([34_000, 34_000, 34_000])
    })

    it('Phần chia đúng bằng bội số 1.000đ thì giữ nguyên', () => {
      const group = aGroup()
        .session({ id: 's1', date: '2026-01-10', courtFee: 90_000, shuttlesUsed: 0, participants: [present('A'), present('B')] })
        .build()

      expect(sessionOf(group, 's1').baseShare).toBe(45_000)
    })

    it('khử nhiễu dấu phẩy động trước khi làm tròn: 50.000,00000000001đ vẫn là 50.000đ', () => {
      // Giá bình quân 800.000 / 24 = 33.333,33...; 15 quả chia 10 người đúng ra là 50.000đ,
      // nhưng phép tính số thực cho 50000.00000000001.
      const ten = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'K']
      const group = aGroup()
        .purchase({ date: '2026-01-05', tubes: 2, amount: 800_000 })
        .session({ id: 's1', date: '2026-01-10', shuttlesUsed: 15, participants: ten.map((p) => present(p)) })
        .build()
      const result = sessionOf(group, 's1')

      expect(result.shuttleCost / 10).toBeGreaterThan(50_000)
      expect(result.baseShare).toBe(50_000)
      expect(result.shares.map((s) => s.share)).toEqual(ten.map(() => 50_000))
    })
  })

  describe('Chi phí chung và Chi phí riêng', () => {
    const group = aGroup()
      .member('An', '2026-01')
      .player('Dũng')
      .player('Phúc')
      .player('Giang')
      .session({
        id: 's1',
        date: '2026-01-10',
        courtFee: 200_000,
        shuttlesUsed: 0,
        sharedCosts: [
          { description: 'Nước', amount: 50_000 },
          { description: 'Thuê vợt', amount: 20_000 },
        ],
        participants: [
          present('An', { personalCosts: [{ description: 'Cuốn cán', amount: 15_000 }] }),
          present('Dũng', {
            personalCosts: [
              { description: 'Nước', amount: 10_000 },
              { description: 'Cuốn cán', amount: 2_500 },
            ],
          }),
          present('Giang'),
          absentNotCounted('Phúc', { personalCosts: [{ description: 'Nước', amount: 8_000 }] }),
        ],
      })
      .build()
    const result = sessionOf(group, 's1')

    it('Chi phí chung cộng vào tổng chi phí và chia đều trong Mẫu số chia', () => {
      expect(result.sharedCostTotal).toBe(70_000)
      expect(result.totalCost).toBe(270_000)
      expect(result.splitCount).toBe(3)
      expect(result.baseShare).toBe(90_000)
      expect(shareOf(result, 'Giang')).toMatchObject({ share: 90_000, personalCosts: 0, amountDue: 90_000 })
    })

    it('Chi phí riêng chỉ cộng vào Phần chia của đúng người đó rồi mới làm tròn', () => {
      expect(shareOf(result, 'An')).toMatchObject({ share: 105_000, personalCosts: 15_000 })
      // 90.000 + 12.500 = 102.500 → 103.000.
      expect(shareOf(result, 'Dũng')).toMatchObject({ share: 103_000, personalCosts: 12_500, amountDue: 103_000 })
    })

    it('Thành viên cố định: Quỹ gánh Phần chia, chỉ phải hoàn lại Chi phí riêng', () => {
      expect(shareOf(result, 'An')).toMatchObject({ bearer: 'fund', amountDue: 15_000 })
    })

    it('Vắng, miễn: Phần chia 0 nhưng Chi phí riêng vẫn tính cho người đó', () => {
      expect(shareOf(result, 'Phúc')).toMatchObject({ inSplitCount: false, share: 0, personalCosts: 8_000, amountDue: 8_000 })
    })
  })

  describe('tiền cầu theo Giá bình quân', () => {
    it('Buổi chơi sau Lần nhập cầu dùng Giá bình quân mới; Buổi chơi trước đó giữ giá cũ', () => {
      const group = withShuttles()
        .session({ id: 'truoc', date: '2026-01-05', shuttlesUsed: 3, participants: [present('A')] })
        .purchase({ date: '2026-01-08', tubes: 2, amount: 600_000 })
        .session({ id: 'sau', date: '2026-01-10', shuttlesUsed: 11, participants: [present('A'), present('B')] })
        .build()

      const before = sessionOf(group, 'truoc')
      expect(before.unitCost).toBe(20_000)
      expect(before.shuttleCost).toBe(60_000)

      // 9 quả × 20.000 + 600.000 = 780.000 cho 33 quả.
      const after = sessionOf(group, 'sau')
      expect(after.unitCost).toBeCloseTo(780_000 / 33, 6)
      expect(after.shuttleCost).toBeCloseTo(260_000, 6)
      expect(after.baseShare).toBe(130_000)
    })

    it('tiền cầu không phụ thuộc asOf: Buổi chơi sau asOf vẫn có kết quả', () => {
      const group = withShuttles()
        .session({ id: 's1', date: '2026-03-01', courtFee: 100_000, shuttlesUsed: 2, participants: [present('A')] })
        .build()

      const result = sessionOf(group, 's1', '2026-02-01')
      expect(result.unitCost).toBe(20_000)
      expect(result.totalCost).toBe(140_000)
    })
  })

  describe('Chưa chốt cầu rồi Chốt cầu', () => {
    const builder = () =>
      withShuttles().session({
        id: 's1',
        date: '2026-01-10',
        courtFee: 300_000,
        participants: [present('A'), present('B'), present('C')],
      })

    it('Chưa chốt cầu: tiền cầu 0, Phần chia là tạm tính', () => {
      const result = sessionOf(builder().build(), 's1')

      expect(result).toMatchObject({ unsettled: true, shuttlesUsed: null, shuttleCost: 0, totalCost: 300_000 })
      expect(result.baseShare).toBe(100_000)
      expect(result.warnings).toEqual([])
    })

    it('Chốt cầu: tiền cầu vào tổng chi phí, Phần chia chính thức', () => {
      const result = sessionOf(builder().updateSession('s1', { shuttlesUsed: 6 }).build(), 's1')

      expect(result).toMatchObject({ unsettled: false, shuttlesUsed: 6, shuttleCost: 120_000, totalCost: 420_000 })
      expect(result.baseShare).toBe(140_000)
    })
  })

  describe('cảnh báo', () => {
    it('Mẫu số chia bằng 0: không chia cho 0, mọi Phần chia là 0 và có cảnh báo', () => {
      const group = withShuttles()
        .session({
          id: 's1',
          date: '2026-01-10',
          courtFee: 300_000,
          shuttlesUsed: 2,
          participants: [absentNotCounted('A'), absentNotCounted('B', { personalCosts: [{ description: 'Nước', amount: 10_000 }] })],
        })
        .build()
      const result = sessionOf(group, 's1')

      expect(result.splitCount).toBe(0)
      expect(result.baseShare).toBe(0)
      expect(result.totalCost).toBe(340_000)
      expect(result.shares.map((s) => [s.share, s.amountDue])).toEqual([
        [0, 0],
        [0, 10_000],
      ])
      expect(result.warnings).toEqual([{ kind: 'zeroSplitCount' }])
    })

    it('Buổi chơi không có Người tham gia nào cũng có cảnh báo Mẫu số chia bằng 0', () => {
      const group = aGroup().session({ id: 's1', date: '2026-01-10', courtFee: 100_000 }).build()

      expect(sessionOf(group, 's1').warnings).toEqual([{ kind: 'zeroSplitCount' }])
    })

    it('dùng quá Kho cầu: cảnh báo kèm số quả thiếu, vẫn tính tiền cầu theo giá gần nhất', () => {
      const group = withShuttles()
        .session({ id: 's1', date: '2026-01-10', shuttlesUsed: 15, participants: [present('A')] })
        .build()
      const result = sessionOf(group, 's1')

      expect(result.warnings).toEqual([{ kind: 'shuttlesExceedStock', shortage: 3 }])
      expect(result.shuttleCost).toBe(300_000)
    })

    it('chưa từng có Giá bình quân: tiền cầu 0 kèm cảnh báo', () => {
      const group = aGroup()
        .session({ id: 's1', date: '2026-01-10', courtFee: 100_000, shuttlesUsed: 3, participants: [present('A')] })
        .build()
      const result = sessionOf(group, 's1')

      expect(result.unitCost).toBeNull()
      expect(result.shuttleCost).toBe(0)
      expect(result.totalCost).toBe(100_000)
      expect(result.warnings).toEqual([{ kind: 'shuttlesExceedStock', shortage: 3 }, { kind: 'noAverageCost' }])
    })

    it('Chốt cầu với 0 quả khi chưa có Giá bình quân thì không cảnh báo', () => {
      const group = aGroup()
        .session({ id: 's1', date: '2026-01-10', courtFee: 100_000, shuttlesUsed: 0, participants: [present('A')] })
        .build()

      expect(sessionOf(group, 's1').warnings).toEqual([])
    })
  })

  describe('sửa hoặc xoá bản ghi cũ', () => {
    it('xoá Lần nhập cầu trước Buổi chơi làm tiền cầu và cảnh báo của Buổi chơi tính lại', () => {
      const builder = withShuttles()
        .purchase({ id: 'p1', date: '2026-01-05', tubes: 1, amount: 360_000 })
        .session({ id: 's1', date: '2026-01-10', shuttlesUsed: 18, participants: [present('A'), present('B')] })

      const before = sessionOf(builder.build(), 's1')
      expect(before.unitCost).toBe(25_000)
      expect(before.warnings).toEqual([])

      const after = sessionOf(builder.removePurchase('p1').build(), 's1')
      expect(after.unitCost).toBe(20_000)
      expect(after.shuttleCost).toBe(360_000)
      expect(after.warnings).toEqual([{ kind: 'shuttlesExceedStock', shortage: 6 }])
    })
  })
})

describe('Tiền sân mặc định', () => {
  it('chưa có Buổi chơi nào trước đó thì không có Tiền sân mặc định', () => {
    const { sessions } = aGroup().session({ date: '2026-01-10', courtFee: 300_000 }).build()

    expect(defaultCourtFee([], '2026-01-10')).toBeNull()
    expect(defaultCourtFee(sessions, '2026-01-10')).toBeNull()
    expect(defaultCourtFee(sessions, '2026-01-05')).toBeNull()
  })

  it('bằng Tiền sân của Buổi chơi gần nhất trước ngày đó, không phụ thuộc thứ tự dữ liệu gốc', () => {
    const { sessions } = aGroup()
      .session({ date: '2026-01-20', courtFee: 350_000 })
      .session({ date: '2026-01-05', courtFee: 280_000 })
      .session({ date: '2026-01-12', courtFee: 300_000 })
      .build()

    expect(defaultCourtFee(sessions, '2026-01-13')).toBe(300_000)
    expect(defaultCourtFee(sessions, '2026-01-12')).toBe(280_000)
    expect(defaultCourtFee(sessions, '2026-02-01')).toBe(350_000)
  })

  it('ngày gần nhất có hai Buổi chơi thì lấy Buổi chơi tạo sau', () => {
    const { sessions } = aGroup()
      .session({ date: '2026-01-10', courtFee: 400_000, createdAt: 2_000 })
      .session({ date: '2026-01-10', courtFee: 300_000, createdAt: 1_000 })
      .build()

    expect(defaultCourtFee(sessions, '2026-01-11')).toBe(400_000)
  })
})

describe('Văn bản Phần chia gửi nhóm chat', () => {
  const builder = () =>
    withShuttles()
      .member('An', '2026-01')
      .player('Dũng')
      .player('Em')
      .player('Phúc')
      .session({
        id: 's1',
        date: '2026-01-10',
        courtFee: 300_000,
        sharedCosts: [{ description: 'Nước', amount: 60_000 }],
        participants: [
          present('An'),
          present('Dũng', { personalCosts: [{ description: 'Cuốn cán', amount: 10_000 }] }),
          absentCounted('Em'),
          absentNotCounted('Phúc'),
        ],
      })

  it('Buổi chơi đã Chốt cầu: tiền sân, số quả, Chi phí chung, Mẫu số chia, mỗi người và Phần chia của Khách', () => {
    const group = builder().updateSession('s1', { shuttlesUsed: 6 }).build()
    const ledger = deriveLedger(group, ASOF)

    expect(shareMessage(ledger.sessions.s1, group.players)).toBe(
      'Buổi T7 10/01 · 18:30–20:30: sân 300k, 6 quả cầu, Nước 60k. 3 người, mỗi người 160k. Khách: Dũng 170k, Em 160k.',
    )
  })

  it('Chưa chốt cầu: ghi rõ là tạm tính, chưa gồm cầu', () => {
    const group = builder().build()
    const ledger = deriveLedger(group, ASOF)

    expect(shareMessage(ledger.sessions.s1, group.players)).toBe(
      'Buổi T7 10/01 · 18:30–20:30: sân 300k, Nước 60k. 3 người, mỗi người 120k (tạm tính, chưa gồm cầu). Khách: Dũng 130k, Em 120k.',
    )
  })

  it('số tiền lẻ và từ một triệu trở lên viết theo kiểu Việt Nam; Giờ chơi theo Buổi chơi', () => {
    const group = aGroup()
      .player('Dũng')
      .session({
        id: 's1',
        date: '2026-03-01',
        playTime: { start: '07:00', end: '09:30' },
        courtFee: 1_250_500,
        shuttlesUsed: 0,
        participants: [present('Dũng')],
      })
      .build()
    const ledger = deriveLedger(group, ASOF)

    expect(shareMessage(ledger.sessions.s1, group.players)).toBe(
      'Buổi CN 01/03 · 07:00–09:30: sân 1.250,5k, 0 quả cầu. 1 người, mỗi người 1.251k. Khách: Dũng 1.251k.',
    )
  })

  it('Mẫu số chia bằng 0: không có Phần chia', () => {
    const group = aGroup()
      .session({ id: 's1', date: '2026-01-10', courtFee: 300_000, participants: [absentNotCounted('An')] })
      .build()
    const ledger = deriveLedger(group, ASOF)

    expect(shareMessage(ledger.sessions.s1, group.players)).toBe(
      'Buổi T7 10/01 · 18:30–20:30: sân 300k. Không có ai trong Mẫu số chia.',
    )
  })
})

describe('Buổi chơi Chưa chốt cầu đã qua ngày', () => {
  const group = withShuttles()
    .member('An', '2026-01')
    .session({ id: 'cũ', date: '2026-01-05', participants: [present('An')] })
    .session({ id: 'đã chốt', date: '2026-01-06', shuttlesUsed: 2, participants: [present('An')] })
    .session({ id: 'cũ hơn', date: '2026-01-03', participants: [present('An')] })
    .session({ id: 'hôm nay', date: '2026-01-10', participants: [present('An')] })
    .session({ id: 'sắp tới', date: '2026-01-12', participants: [present('An')] })
    .build()

  it('chỉ gồm Buổi chơi Chưa chốt cầu có ngày trước hôm nay, cũ nhất trước', () => {
    const ledger = deriveLedger(group, '2026-01-10')
    expect(unsettledPastSessions(ledger).map((s) => s.sessionId)).toEqual(['cũ hơn', 'cũ'])
  })

  it('Buổi chơi hôm nay chưa bị cảnh báo; sang ngày hôm sau thì có', () => {
    expect(unsettledPastSessions(deriveLedger(group, '2026-01-11')).map((s) => s.sessionId)).toEqual(['cũ hơn', 'cũ', 'hôm nay'])
  })
})
