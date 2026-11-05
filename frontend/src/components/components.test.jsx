import { describe, expect, it, vi as mock } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { MemoryRouter } from 'react-router'
import { Button } from './Button.jsx'
import { ConfirmDialog } from './ConfirmDialog.jsx'
import { DataTable } from './DataTable.jsx'
import { DateField } from './DateField.jsx'
import { FilterBar } from './FilterBar.jsx'
import { Select } from './Select.jsx'
import { BlockError, EmptyState } from './States.jsx'
import { FlagChip, StatusPill } from './StatusPill.jsx'
import { Tabs } from './Tabs.jsx'
import { TextField } from './TextField.jsx'
import { ApiError } from '../api/http.js'

const COLUMNS = [
  { key: 'name', header: 'Sinh viên', sortable: true },
  { key: 'code', header: 'MSSV', numeric: true },
]
const ROWS = [{ id: 1, name: 'Trần Thị Bảo Ngọc', code: '2212345' }, { id: 2, name: 'Lê Minh Khang', code: null }]

describe('Button', () => {
  it('stays readable when disabled and exposes its reason; busy keeps the label meaningful', () => {
    render(<><Button disabled reasonId="r">Gửi báo cáo</Button><span id="r">Chưa có giảng viên hướng dẫn</span>
      <Button busy busyLabel="Đang lưu…">Lưu</Button></>)
    const blocked = screen.getByRole('button', { name: 'Gửi báo cáo' })
    expect(blocked).toBeDisabled()
    expect(blocked).toHaveAccessibleDescription('Chưa có giảng viên hướng dẫn')
    const busy = screen.getByRole('button', { name: 'Đang lưu…' })
    expect(busy).toBeDisabled()
    expect(busy).toHaveAttribute('aria-busy', 'true')
  })
})

describe('fields', () => {
  it('link label, help and error to the control', () => {
    render(<><TextField label="Số chỗ" required help="Ít nhất 1." error="Số chỗ phải từ 1 trở lên." />
      <Select label="Kỳ thực tập" placeholder="Chọn kỳ" options={[{ value: '1', label: 'HK1 2026–2027' }]} /></>)
    const input = screen.getByLabelText(/Số chỗ/)
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('Ít nhất 1. Số chỗ phải từ 1 trở lên.')
    expect(screen.getByText('(bắt buộc)')).toBeInTheDocument()
    expect(screen.getByLabelText('Kỳ thực tập')).toHaveDisplayValue('Chọn kỳ')
  })

  it('DateField accepts Vietnamese input, shows dd/MM/yyyy and reports ISO', async () => {
    const user = userEvent.setup()
    const changes = []
    function Harness() {
      const [value, setValue] = useState(null)
      return <DateField label="Hạn nộp hồ sơ" value={value} onChange={(iso) => { changes.push(iso); setValue(iso) }} />
    }
    render(<Harness />)
    const input = screen.getByLabelText(/Hạn nộp hồ sơ/)
    await user.type(input, '3/8/2026')
    await user.tab()
    expect(input).toHaveValue('03/08/2026')
    expect(changes.at(-1)).toBe('2026-08-03')

    await user.clear(input)
    await user.type(input, '31/02/2026')
    await user.tab()
    expect(screen.getByText(/Ngày không hợp lệ/)).toBeInTheDocument()
    expect(changes.at(-1)).toBeNull()
  })
})

describe('StatusPill', () => {
  it('carries the state in words, not colour alone', () => {
    render(<><StatusPill tone="waiting">Chờ xét duyệt</StatusPill><FlagChip tone="negative">Quá hạn</FlagChip></>)
    expect(screen.getByText('Chờ xét duyệt')).toBeInTheDocument()
    expect(screen.getByText('Quá hạn')).toBeInTheDocument()
  })
})

describe('DataTable', () => {
  it('renders rows with a missing value as an em dash and marks the sorted column', async () => {
    const onSort = mock.fn()
    render(<DataTable caption="Thực tập" columns={COLUMNS} rows={ROWS} rowKey={(r) => r.id} emptyMessage="—"
      sort={{ key: 'name', dir: 'asc' }} onSort={onSort} />)
    const table = screen.getByRole('table', { name: 'Thực tập' })
    expect(within(table).getAllByRole('row')).toHaveLength(3)
    expect(within(table).getByText('—')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: /Sinh viên/ })).toHaveAttribute('aria-sort', 'ascending')
    await userEvent.click(screen.getByRole('button', { name: /Sinh viên/ }))
    expect(onSort).toHaveBeenCalledWith('name')
  })

  it('shows loading, empty, filtered-empty and error states inside the table frame', async () => {
    const { rerender } = render(<DataTable caption="T" columns={COLUMNS} rowKey={(r) => r.id} loading emptyMessage="x" />)
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true')

    rerender(<DataTable caption="T" columns={COLUMNS} rows={[]} rowKey={(r) => r.id} emptyMessage="Chưa có thực tập nào." />)
    expect(screen.getByText('Chưa có thực tập nào.')).toBeInTheDocument()

    const clear = mock.fn()
    rerender(<DataTable caption="T" columns={COLUMNS} rows={[]} rowKey={(r) => r.id} filtered onClearFilters={clear} emptyMessage="x" />)
    await userEvent.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }))
    expect(clear).toHaveBeenCalled()

    const retry = mock.fn()
    rerender(<DataTable caption="T" columns={COLUMNS} rowKey={(r) => r.id} error="Không tải được danh sách." onRetry={retry} emptyMessage="x" />)
    expect(screen.getByRole('alert')).toHaveTextContent('Không tải được danh sách.')
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(retry).toHaveBeenCalled()
  })
})

describe('FilterBar, Tabs, EmptyState, BlockError', () => {
  it('announces the result count and offers a reset only when filters are set', () => {
    render(<FilterBar countLabel="28 đơn" canReset onReset={() => {}}><TextField label="Tìm" /></FilterBar>)
    expect(screen.getByText('28 đơn')).toHaveAttribute('aria-live', 'polite')
    expect(screen.getByRole('button', { name: 'Xóa bộ lọc' })).toBeInTheDocument()
  })

  it('marks the current tab with aria-current', () => {
    render(<MemoryRouter initialEntries={['/dpv/tin']}>
      <Tabs label="Trạng thái" items={[{ to: '/dpv/tin', label: 'Chờ duyệt', count: 3 }, { to: '/dpv/tin/da-dang', label: 'Đã đăng' }]} />
    </MemoryRouter>)
    expect(screen.getByRole('link', { name: /Chờ duyệt/ })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Đã đăng' })).not.toHaveAttribute('aria-current')
  })

  it('treats tabs that differ only by query string as different views', () => {
    render(<MemoryRouter initialEntries={['/dpv/thuc-tap?tab=can-phan-cong']}>
      <Tabs label="Trạng thái" items={[{ to: '/dpv/thuc-tap', label: 'Tất cả' }, { to: '/dpv/thuc-tap?tab=can-phan-cong', label: 'Cần phân công giảng viên' }]} />
    </MemoryRouter>)
    expect(screen.getByRole('link', { name: 'Cần phân công giảng viên' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Tất cả' })).not.toHaveAttribute('aria-current')
  })

  it('keeps empty and error blocks as one sentence plus the next step', () => {
    render(<><EmptyState action={<button>Tạo tin thực tập</button>}>Chưa có tin thực tập nào.</EmptyState>
      <BlockError message="Không tải được danh sách đơn." lastUpdated="09:14" /></>)
    expect(screen.getByText('Chưa có tin thực tập nào.')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Không tải được danh sách đơn. Lần cập nhật gần nhất 09:14.')
  })
})

describe('ConfirmDialog', () => {
  function Harness({ onConfirm, reasonRequired = true }) {
    const [open, setOpen] = useState(false)
    return (
      <>
        <button onClick={() => setOpen(true)}>Hủy thực tập…</button>
        <ConfirmDialog open={open} title="Hủy thực tập của Trần Thị Bảo Ngọc?" confirmLabel="Hủy thực tập" busyLabel="Đang hủy…"
          danger reasonLabel="Lý do" reasonRequired={reasonRequired} onConfirm={onConfirm} onClose={() => setOpen(false)}>
          Thực tập sẽ chuyển sang Đã hủy.
        </ConfirmDialog>
      </>
    )
  }

  it('requires a reason, names the action, and passes the trimmed reason on confirm', async () => {
    const user = userEvent.setup()
    const onConfirm = mock.fn(async () => {})
    render(<Harness onConfirm={onConfirm} />)
    await user.click(screen.getByRole('button', { name: 'Hủy thực tập…' }))
    const dialog = screen.getByRole('dialog', { name: 'Hủy thực tập của Trần Thị Bảo Ngọc?' })
    expect(dialog).toHaveAccessibleDescription('Thực tập sẽ chuyển sang Đã hủy.')

    await user.click(within(dialog).getByRole('button', { name: 'Hủy thực tập' }))
    expect(within(dialog).getByText('Vui lòng nhập lý do.')).toBeInTheDocument()
    expect(onConfirm).not.toHaveBeenCalled()

    await user.type(within(dialog).getByLabelText(/Lý do/), '  Sinh viên chuyển trường  ')
    await user.click(within(dialog).getByRole('button', { name: 'Hủy thực tập' }))
    expect(onConfirm).toHaveBeenCalledWith('Sinh viên chuyển trường')
  })

  it('shows the server refusal inside the dialog and keeps it open', async () => {
    const user = userEvent.setup()
    const onConfirm = mock.fn(async () => { throw new ApiError(422, 'ACTIVE_PLACEMENT_IN_TERM', 'Sinh viên đã có một thực tập còn hiệu lực trong kỳ HK1 2026–2027.') })
    render(<Harness onConfirm={onConfirm} reasonRequired={false} />)
    await user.click(screen.getByRole('button', { name: 'Hủy thực tập…' }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Hủy thực tập' }))
    await waitFor(() => expect(within(dialog).getByRole('alert')).toHaveTextContent('Sinh viên đã có một thực tập còn hiệu lực'))
    expect(within(dialog).getByRole('button', { name: 'Hủy thực tập' })).toBeEnabled()
  })
})
