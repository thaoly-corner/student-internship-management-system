import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderApp } from '../../test/renderApp.jsx'
import { ACCOUNTS, state } from '../../test/server.js'

beforeEach(() => { state.session = ACCOUNTS['sv.test@sims.example.edu'] })
const report = (version) => ({ id: version, version, submittedAt: '2026-11-13T03:00:00Z', file: { id: 9200 + version, name: `v${version}.pdf`, sizeBytes: 100 } })
const pdf = (name) => new File(['%PDF-1.7'], name, { type: 'application/pdf' })

describe('Báo cáo cuối kỳ', () => {
  it('shows empty state and validates the file', async () => {
    const user = userEvent.setup()
    renderApp('/sv/tai-lieu')
    expect(await screen.findByText('Chưa nộp báo cáo cuối kỳ.')).toBeInTheDocument()
    const details = screen.getByRole('region', { name: 'Thông tin bài nộp' })
    expect(within(details).getByText('Chưa nộp báo cáo')).toBeInTheDocument()
    // Only rows backed by data are shown: grading, deadline and comments have no source on S-08.
    expect(within(details).queryByText(/Trạng thái chấm điểm|Thời gian còn lại|Xem nhận xét/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Nộp báo cáo' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Vui lòng chọn tệp.')
  })
  it('opens the file picker when the empty upload area is clicked', async () => {
    renderApp('/sv/tai-lieu')
    const zone = await screen.findByRole('group', { name: 'Khu vực chọn hoặc kéo thả tệp báo cáo' })
    const input = zone.querySelector('input[type="file"]')
    const openPicker = vi.spyOn(input, 'click').mockImplementation(() => {})
    fireEvent.click(within(zone).getByText('Kéo và thả tệp vào đây'))
    expect(openPicker).toHaveBeenCalledOnce()
    openPicker.mockRestore()
  })
  it('accepts a dropped report and rejects an invalid or multiple files', async () => {
    renderApp('/sv/tai-lieu')
    const zone = await screen.findByRole('group', { name: 'Khu vực chọn hoặc kéo thả tệp báo cáo' })
    fireEvent.drop(zone, { dataTransfer: { files: [pdf('bao-cao.pdf')] } })
    expect(within(zone).getByText('bao-cao.pdf')).toBeInTheDocument()
    fireEvent.drop(zone, { dataTransfer: { files: [new File(['x'], 'anh.png')] } })
    expect(screen.getByRole('alert')).toHaveTextContent('Chỉ chấp nhận tệp PDF hoặc DOCX.')
    fireEvent.drop(zone, { dataTransfer: { files: [pdf('a.pdf'), pdf('b.pdf')] } })
    expect(screen.getByRole('alert')).toHaveTextContent('Vui lòng chọn một tệp báo cáo.')
  })
  it('shows a compact selected file and allows replacing or removing it', async () => {
    const user = userEvent.setup()
    renderApp('/sv/tai-lieu')
    await screen.findByText('Chưa nộp báo cáo cuối kỳ.')
    await user.upload(document.querySelector('[data-file-input="bao-cao-cuoi-ky-tep"]'), pdf('dau.pdf'))
    const zone = screen.getByRole('group', { name: 'Khu vực chọn hoặc kéo thả tệp báo cáo' })
    expect(within(zone).getByText('Tệp đã chọn')).toBeInTheDocument()
    expect(within(zone).queryByText('Kéo và thả tệp vào đây')).not.toBeInTheDocument()
    await user.upload(document.querySelector('[data-file-input="bao-cao-cuoi-ky-tep-thay"]'), pdf('moi.pdf'))
    expect(within(zone).getByText('moi.pdf')).toBeInTheDocument()
    expect(screen.getByLabelText(/Tên tệp khi nộp/)).toHaveValue('moi')
    await user.click(within(zone).getByRole('button', { name: 'Bỏ chọn' }))
    expect(within(zone).getByText('Kéo và thả tệp vào đây')).toBeInTheDocument()
  })
  it('submits again after confirmation and keeps history', async () => {
    state.finalReports = [report(1)]
    const user = userEvent.setup()
    renderApp('/sv/tai-lieu')
    await screen.findAllByText('v1.pdf')
    await user.upload(document.querySelector('[data-file-input="bao-cao-cuoi-ky-tep"]'), pdf('v2.pdf'))
    const name = screen.getByLabelText(/Tên tệp khi nộp/)
    expect(name).toHaveValue('v2')
    await user.clear(name)
    await user.click(screen.getByRole('button', { name: 'Nộp lại báo cáo' }))
    expect(screen.getByText('Vui lòng nhập tên tệp.')).toBeInTheDocument()
    await user.type(name, 'bao-cao-moi')
    await user.click(screen.getByRole('button', { name: 'Nộp lại báo cáo' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Nộp lại' }))
    expect(await screen.findAllByText('bao-cao-moi.pdf')).toHaveLength(2)
    const history = screen.getByText('Xem lịch sử phiên bản (2)')
    expect(history.parentElement).not.toHaveAttribute('open')
    await user.click(history)
    expect(await screen.findAllByText('bao-cao-moi.pdf')).toHaveLength(2)
    expect(within(screen.getByRole('region', { name: 'Thông tin bài nộp' })).getByText('Đã nộp')).toBeInTheDocument()
    expect(screen.getByText('v1.pdf')).toBeVisible()
    await user.click(history)
    expect(history.parentElement).not.toHaveAttribute('open')
  })
  it('displays server validation and disables submission for terminal placement', async () => {
    state.serverRefusesType = true
    const user = userEvent.setup()
    renderApp('/sv/tai-lieu')
    await screen.findByText('Chưa nộp báo cáo cuối kỳ.')
    await user.upload(document.querySelector('[data-file-input="bao-cao-cuoi-ky-tep"]'), pdf('fake.pdf'))
    await user.click(screen.getByRole('button', { name: 'Nộp báo cáo' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Chỉ chấp nhận tệp PDF hoặc DOCX.')
  })
  it('shows a read-only terminal state', async () => {
    state.placements[0].status = 'CANCELLED'
    state.finalReports = [report(1)]
    renderApp('/sv/tai-lieu')
    expect(await screen.findByText('Thực tập đã kết thúc; không thể nộp báo cáo.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Nộp lại báo cáo/ })).not.toBeInTheDocument()
  })
})
