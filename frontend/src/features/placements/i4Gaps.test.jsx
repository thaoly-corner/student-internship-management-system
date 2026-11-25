import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { renderApp } from '../../test/renderApp.jsx'
import { ACCOUNTS, server, state } from '../../test/server.js'

const ended = (p, values = {}) => {
  p.status = 'IN_PROGRESS'
  p.completion = { periodEnded: true, finalReport: true, companyEvaluation: false, lecturerEvaluation: false, ...values }
}

describe('K-05 / K-01 cần chú ý (FR-62, FR-65)', () => {
  it('lists only ended, open placements in the Cần chú ý tab with the missing conditions', async () => {
    state.session = ACCOUNTS['dpv.test@sims.example.edu']
    ended(state.placements[1])
    renderApp('/dpv/thuc-tap?nhom=can-chu-y')
    const table = await screen.findByRole('table', { name: 'Danh sách thực tập' })
    expect(await within(table).findByText('Lê Minh Khang')).toBeInTheDocument()
    expect(within(table).queryByText('Trần Thị Bảo Ngọc')).not.toBeInTheDocument()
    expect(within(table).getByText('Đã hết đợt')).toBeInTheDocument()
    expect(within(table).getByText('2/4 điều kiện')).toBeInTheDocument()
    expect(within(table).getByText('Thiếu: đánh giá doanh nghiệp, đánh giá giảng viên')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Cần chú ý' })).toHaveAttribute('aria-current', 'page')
  })

  it('shows not applicable for a cancelled placement and no ended flag before the period ends', async () => {
    state.session = ACCOUNTS['dpv.test@sims.example.edu']
    state.placements[0].status = 'CANCELLED'
    state.placements[0].cancellation = { at: '2026-11-06T00:00:00Z', by: 'ThS. Phạm Thu Hà', reason: 'Thử' }
    renderApp('/dpv/thuc-tap')
    const table = await screen.findByRole('table', { name: 'Danh sách thực tập' })
    expect(await within(table).findByText('Không áp dụng')).toBeInTheDocument()
    expect(within(table).getByText('0/4 điều kiện')).toBeInTheDocument()
    expect(within(table).queryByText('Đã hết đợt')).not.toBeInTheDocument()
  })

  it('K-01 counts placements needing attention and links to the tab', async () => {
    state.session = ACCOUNTS['dpv.test@sims.example.edu']
    ended(state.placements[0]); ended(state.placements[1], { companyEvaluation: true })
    renderApp('/dpv')
    const link = await screen.findByRole('link', { name: 'Thực tập cần chú ý 2 thực tập cần chú ý' })
    expect(link).toHaveAttribute('href', '/dpv/thuc-tap?nhom=can-chu-y')
  })
})

describe('C-01 / L-01 đánh giá cần nộp (DEC-07)', () => {
  it('C-01 lists the company placements still waiting for its evaluation, with a link to the form', async () => {
    state.session = ACCOUNTS['dn.test@sims.example.edu']
    state.placements[0].completion.companyEvaluation = true
    renderApp('/dn')
    const panel = await screen.findByRole('region', { name: 'Đánh giá cần nộp' })
    expect(await within(panel).findByRole('link', { name: 'Đánh giá Lê Minh Khang' })).toHaveAttribute('href', '/dn/thuc-tap/502/danh-gia')
    expect(within(panel).queryByText(/Trần Thị Bảo Ngọc/)).not.toBeInTheDocument()
  })

  it('L-01 lists only the own assigned placements and says so when nothing is due', async () => {
    state.session = ACCOUNTS['gv.test@sims.example.edu']
    const first = renderApp('/gv')
    const panel = await screen.findByRole('region', { name: 'Đánh giá cần nộp' })
    expect(await within(panel).findByRole('link', { name: 'Đánh giá Lê Minh Khang' })).toHaveAttribute('href', '/gv/thuc-tap/502/danh-gia')
    first.unmount()
    state.placements[1].completion.lecturerEvaluation = true
    renderApp('/gv')
    const again = await screen.findByRole('region', { name: 'Đánh giá cần nộp' })
    expect(await within(again).findByText('Không có đánh giá nào cần nộp.')).toBeInTheDocument()
  })
})

describe('X-03 điều kiện và tổng hợp kết quả (FR-62, FR-63)', () => {
  it('shows the conditions and the result summary to the coordinator once completed', async () => {
    state.session = ACCOUNTS['dpv.test@sims.example.edu']
    state.placements[1].status = 'COMPLETED'
    server.use(http.get('/api/v1/placements/502/result', () => HttpResponse.json({ companyMean: 7.0, lecturerMean: 7.5, overall: 7.3 })))
    renderApp('/thuc-tap/502/truy-vet')
    expect(await screen.findByRole('region', { name: 'Tiến trình thực tập' })).toBeInTheDocument()
    const summary = await screen.findByRole('region', { name: 'Tổng hợp kết quả' })
    const table = await within(summary).findByRole('table', { name: 'Tổng hợp kết quả thực tập' })
    expect(within(table).getByRole('row', { name: 'Kết quả tổng hợp 7,3' })).toBeInTheDocument()
    expect(within(table).getByRole('row', { name: 'Điểm doanh nghiệp (trung bình) 7,0' })).toBeInTheDocument()
    expect(within(summary).getByText(/chỉ mang tính tham khảo/)).toBeInTheDocument()
  })

  it('does not request scores before completion', async () => {
    state.session = ACCOUNTS['gv.test@sims.example.edu']
    let called = false
    server.use(http.get('/api/v1/placements/502/result', () => { called = true; return HttpResponse.json({}) }))
    renderApp('/thuc-tap/502/truy-vet')
    // Before Completed the Tổng quan of the dossier has no result panel and asks for no scores (PA-13).
    expect(await screen.findByRole('region', { name: 'Tiến trình thực tập' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Tổng hợp kết quả' })).not.toBeInTheDocument()
    expect(called).toBe(false)
  })

  it('gives the company the limited view without the result summary', async () => {
    state.session = ACCOUNTS['dn.test@sims.example.edu']
    state.placements[1].status = 'COMPLETED'
    // The old address leads to the Tổng quan of the Company dossier, which holds the chain (DEC-17).
    renderApp('/thuc-tap/502/lich-su')
    expect(await screen.findByRole('list', { name: 'Các bước thực tập' })).toBeInTheDocument()
    expect(await screen.findByRole('region', { name: 'Tiến trình thực tập' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Tổng hợp kết quả' })).not.toBeInTheDocument()
  })
})

describe('S-09 kết quả thực tập (FR-57)', () => {
  it('shows both evaluations with scores and comments, then the summary, after completion', async () => {
    state.session = ACCOUNTS['sv.test@sims.example.edu']
    state.placements[0].status = 'COMPLETED'
    server.use(
      http.get('/api/v1/placements/501/result', () => HttpResponse.json({ companyMean: 8.25, lecturerMean: 8.0, overall: 8.1 })),
      http.get('/api/v1/placements/501/result/evaluations', () => HttpResponse.json([
        { type: 'COMPANY', submittedAt: '2027-02-16T02:00:00Z', comments: 'Chủ động, tiến bộ nhanh.', criteria: [
          { code: 'KNOWLEDGE', label: 'Kiến thức và kỹ năng chuyên môn', score: 8.5, comment: 'Nắm vững Java' },
          { code: 'QUALITY', label: 'Chất lượng công việc', score: 8.0, comment: null }] },
        { type: 'LECTURER', submittedAt: '2027-02-17T02:00:00Z', comments: null, criteria: [
          { code: 'REPORT', label: 'Chất lượng báo cáo', score: 8.0, comment: null }] },
      ])))
    renderApp('/sv/ket-qua')
    const company = await screen.findByRole('region', { name: 'Đánh giá của doanh nghiệp' })
    expect(within(company).getByRole('row', { name: /Kiến thức và kỹ năng chuyên môn.*8,5/ })).toBeInTheDocument()
    expect(within(company).getByText('Nắm vững Java')).toBeInTheDocument()
    expect(within(company).getByText('Chủ động, tiến bộ nhanh.')).toBeInTheDocument()
    expect(within(company).getByText('16/02/2027 09:00')).toBeInTheDocument()
    const lecturer = screen.getByRole('region', { name: 'Đánh giá của giảng viên' })
    expect(within(lecturer).getByText('Không có nhận xét')).toBeInTheDocument()
    const summary = await screen.findByRole('region', { name: 'Tổng hợp kết quả' })
    expect(await within(summary).findByRole('row', { name: 'Kết quả tổng hợp 8,1' })).toBeInTheDocument()
  })
})
