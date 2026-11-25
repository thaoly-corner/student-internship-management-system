import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderApp } from '../../test/renderApp.jsx'
import { ACCOUNTS, state } from '../../test/server.js'
import { checkFile, MAX_FILE_BYTES } from '../../lib/files.js'
import { formatFileSize } from '../../lib/format.js'
import { pickOwnPlacement } from './DocumentsPage.jsx'

beforeEach(() => { state.session = ACCOUNTS['sv.test@sims.example.edu'] })

const sized = (name, bytes, type = 'application/pdf') => {
  const file = new File(['%PDF-1.7'], name, { type })
  Object.defineProperty(file, 'size', { value: bytes })
  return file
}

describe('M11 · FileField rules (FR-44, NFR-05)', () => {
  it('accepts exactly 10 MB PDF/DOCX and refuses one byte more, other types and empty files', () => {
    expect(checkFile(sized('a.pdf', MAX_FILE_BYTES))).toBeNull()
    expect(checkFile(sized('B.DOCX', 1200))).toBeNull()
    expect(checkFile(sized('a.pdf', MAX_FILE_BYTES + 1))).toBe('Tệp vượt quá 10 MB (hiện 10,0 MB).')
    expect(checkFile(sized('a.pdf', 13002342))).toBe('Tệp vượt quá 10 MB (hiện 12,4 MB).')
    expect(checkFile(sized('setup.exe', 100))).toBe('Chỉ chấp nhận tệp PDF hoặc DOCX.')
    expect(checkFile(sized('anh.png', 100))).toBe('Chỉ chấp nhận tệp PDF hoặc DOCX.')
    expect(checkFile(sized('rong.pdf', 0))).toBe('Tệp rỗng. Vui lòng chọn tệp khác.')
    expect(checkFile(null)).toBe('Vui lòng chọn tệp.')
    expect(formatFileSize(482304)).toBe('471 KB')
    expect(formatFileSize(812)).toBe('812 byte')
  })

  it('picks the active placement over a cancelled one', () => {
    expect(pickOwnPlacement([{ id: 1, status: 'CANCELLED' }, { id: 2, status: 'IN_PROGRESS' }]).id).toBe(2)
    expect(pickOwnPlacement([{ id: 1, status: 'CANCELLED' }]).id).toBe(1)
    expect(pickOwnPlacement([])).toBeNull()
  })
})

describe('M11 · S-08 Tài liệu liên quan (FR-45, PA-30)', () => {
  it('lists documents with an authorized download link, reachable from the sidebar', async () => {
    const user = userEvent.setup()
    renderApp('/sv')
    // DEC-16: S-08 is a tab of the "Kỳ thực tập của tôi" dossier.
    await user.click(await screen.findByRole('link', { name: 'Kỳ thực tập của tôi' }))
    await user.click(await screen.findByRole('link', { name: 'Tài liệu và báo cáo cuối kỳ' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Kỳ thực tập của tôi' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Báo cáo cuối kỳ và tài liệu liên quan' })).toBeInTheDocument()
    const row = (await screen.findByText('Hợp đồng thực tập')).closest('tr')
    expect(within(row).getByText('hop-dong-thuc-tap.pdf')).toBeInTheDocument()
    expect(within(row).getByText('471 KB')).toBeInTheDocument()
    expect(within(row).getByRole('link', { name: 'Tải xuống Hợp đồng thực tập' })).toHaveAttribute('href', '/api/v1/files/9001')
    expect(screen.getByRole('heading', { name: 'Báo cáo cuối kỳ' })).toBeInTheDocument()
  })

  it('validates title and file before sending, then uploads and shows the new row', async () => {
    const user = userEvent.setup()
    renderApp('/sv/tai-lieu')
    await user.click(await screen.findByRole('button', { name: 'Tải lên' }))
    const summary = await screen.findByRole('alert')
    expect(summary).toHaveTextContent('Chưa tải lên được. Vui lòng sửa 2 lỗi:')
    expect(summary).toHaveFocus()
    expect(within(summary).getByRole('link', { name: 'Vui lòng nhập tiêu đề tài liệu.' })).toHaveAttribute('href', '#tai-lieu-tieu-de')
    expect(state.uploads).toBe(0)

    const input = document.querySelector('[data-file-input="tai-lieu-tep"]')
    await user.upload(input, sized('lon.pdf', 13002342))
    expect(await screen.findAllByText('Tệp vượt quá 10 MB (hiện 12,4 MB).')).not.toHaveLength(0)
    expect(screen.getByRole('button', { name: /Tệp đính kèm/ })).toHaveAttribute('aria-describedby', 'tai-lieu-tep-constraint tai-lieu-tep-error')
    expect(document.getElementById('tai-lieu-tep-constraint')).toHaveTextContent('PDF hoặc DOCX, tối đa 10 MB')

    await user.upload(input, sized('Báo cáo tuần 1.pdf', 2048))
    expect(screen.queryByText(/Tệp vượt quá 10 MB/)).not.toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Tệp đã chọn' })).getByText('Báo cáo tuần 1.pdf')).toBeInTheDocument()
    await user.type(screen.getByLabelText(/Tiêu đề/), 'Báo cáo tuần 1')
    await user.click(screen.getByRole('button', { name: 'Tải lên' }))
    expect(await screen.findByText('Đã tải lên tài liệu “Báo cáo tuần 1”.')).toBeInTheDocument()
    expect(state.uploads).toBe(1)
    const row = (await screen.findByText('Báo cáo tuần 1.pdf')).closest('tr')
    expect(within(row).getByText('Báo cáo tuần 1')).toBeInTheDocument()
    expect(screen.getByLabelText(/Tiêu đề/)).toHaveValue('')
    expect(screen.queryByRole('list', { name: 'Tệp đã chọn' })).not.toBeInTheDocument()
  })

  it('accepts a dropped document and lets the student replace or remove it', async () => {
    const user = userEvent.setup()
    renderApp('/sv/tai-lieu')
    const zone = await screen.findByRole('group', { name: 'Khu vực chọn hoặc kéo thả tệp tài liệu' })
    fireEvent.drop(zone, { dataTransfer: { files: [sized('hop-dong.pdf', 100)] } })
    expect(within(zone).getByText('hop-dong.pdf')).toBeInTheDocument()
    expect(within(zone).getByText('Tệp đã chọn')).toBeInTheDocument()
    await user.upload(document.querySelector('[data-file-input="tai-lieu-tep-thay"]'), sized('thay-moi.pdf', 100))
    expect(within(zone).getByText('thay-moi.pdf')).toBeInTheDocument()
    await user.click(within(zone).getByRole('button', { name: 'Bỏ chọn' }))
    expect(within(zone).getByText('Kéo và thả tệp vào đây')).toBeInTheDocument()
  })

  it('maps a server file refusal onto the file field', async () => {
    state.serverRefusesType = true
    const user = userEvent.setup()
    renderApp('/sv/tai-lieu')
    await user.type(await screen.findByLabelText(/Tiêu đề/), 'Ảnh đổi đuôi')
    await user.upload(document.querySelector('[data-file-input="tai-lieu-tep"]'), sized('anh.pdf', 100))
    await user.click(screen.getByRole('button', { name: 'Tải lên' }))
    expect(await screen.findAllByText('Chỉ chấp nhận tệp PDF hoặc DOCX.')).toHaveLength(2) // summary link + field
    expect(state.uploads).toBe(0)
  })

  it('confirms deletion, names the document, and removes the row', async () => {
    const user = userEvent.setup()
    renderApp('/sv/tai-lieu')
    await user.click(await screen.findByRole('button', { name: 'Xóa Hợp đồng thực tập' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Xóa tài liệu “Hợp đồng thực tập”?')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Hủy bỏ' }))
    expect(state.documents).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Xóa Hợp đồng thực tập' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa tài liệu' }))
    expect(await screen.findByText('Đã xóa tài liệu “Hợp đồng thực tập”.')).toBeInTheDocument()
    expect(await screen.findByText('Chưa có tài liệu nào.')).toBeInTheDocument()
    expect(state.documents).toHaveLength(0)
  })

  it('shows the server refusal in the dialog when the placement was cancelled meanwhile, then turns read-only', async () => {
    const user = userEvent.setup()
    renderApp('/sv/tai-lieu')
    await user.click(await screen.findByRole('button', { name: 'Xóa Hợp đồng thực tập' }))
    state.placements[0].status = 'CANCELLED'
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa tài liệu' }))
    expect(await within(screen.getByRole('dialog')).findByText('Thực tập đã hoàn thành hoặc đã hủy nên không thể tải lên hay xóa tài liệu.')).toBeInTheDocument()
    expect(state.documents).toHaveLength(1)
  })

  it('is read-only for a cancelled placement: download stays, upload and delete are gone', async () => {
    state.placements[0].status = 'CANCELLED'
    renderApp('/sv/tai-lieu')
    expect(await screen.findByText('Thực tập đã hủy · chỉ xem, không thể tải lên hay xóa tài liệu.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Tải xuống Hợp đồng thực tập' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tải lên' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Xóa/ })).not.toBeInTheDocument()
  })

  it('shows the empty state with a link to applications when there is no placement', async () => {
    state.placements = []
    renderApp('/sv/tai-lieu')
    expect(await screen.findByText('Bạn chưa có thực tập được duyệt trong kỳ đang mở.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Xem đơn ứng tuyển của tôi' })).toHaveAttribute('href', '/sv/don')
  })

  it('is not reachable by other roles', async () => {
    state.session = ACCOUNTS['dpv.test@sims.example.edu']
    renderApp('/sv/tai-lieu')
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Báo cáo cuối kỳ' })).not.toBeInTheDocument())
    expect(await screen.findByRole('heading', { level: 1 })).not.toHaveTextContent('Tài liệu')
  })
})
