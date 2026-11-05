import { useId, useState } from 'react'
import { Button } from '../../components/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { DataTable } from '../../components/DataTable.jsx'
import { DateField } from '../../components/DateField.jsx'
import { ErrorSummary } from '../../components/ErrorSummary.jsx'
import { FilterBar } from '../../components/FilterBar.jsx'
import { Notice } from '../../components/Notice.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { Select } from '../../components/Select.jsx'
import { BlockError, EmptyState, ReadOnlyBanner, Skeleton } from '../../components/States.jsx'
import { FlagChip, StatusPill } from '../../components/StatusPill.jsx'
import { Tabs } from '../../components/Tabs.jsx'
import { TextArea } from '../../components/TextArea.jsx'
import { TextField } from '../../components/TextField.jsx'
import { ApiError } from '../../api/http.js'
import { formatDate } from '../../lib/format.js'
import styles from './Gallery.module.css'

// DEV ONLY (M01): every base component in every state, for review at 1366×768. Not routed in production builds.
// All rows below are fictional sample data, labelled as such on the page.
const SAMPLE_ROWS = [
  { id: 1, name: 'Trần Thị Bảo Ngọc', code: '2212345', company: 'Công ty TNHH Công nghệ Lá Me', end: '2026-10-31', status: ['active', 'Đang thực tập'] },
  { id: 2, name: 'Lê Minh Khang', code: '2212346', company: 'Công ty CP Phần mềm Sông Xanh', end: '2026-11-28', status: ['waiting', 'Chờ xét duyệt'] },
  { id: 3, name: 'Đặng Thu Trang', code: '2212347', company: 'Công ty TNHH Giải pháp Mây Trắng', end: '2026-09-30', status: ['done', 'Hoàn thành'] },
]

const COLUMNS = [
  { key: 'name', header: 'Sinh viên', sortable: true, render: (row) => <a href="#">{row.name}</a> },
  { key: 'code', header: 'MSSV', numeric: true },
  { key: 'company', header: 'Doanh nghiệp' },
  { key: 'end', header: 'Ngày kết thúc dự kiến', numeric: true, sortable: true, render: (row) => formatDate(row.end) },
  { key: 'status', header: 'Trạng thái', render: (row) => <StatusPill tone={row.status[0]}>{row.status[1]}</StatusPill> },
]

function Section({ title, children }) {
  const headingId = useId() // ids must not contain spaces: aria-labelledby splits on whitespace
  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.heading}>{title}</h2>
      {children}
    </section>
  )
}

export function Gallery() {
  const [date, setDate] = useState('2026-08-03')
  const [dialog, setDialog] = useState(null)
  const [sort, setSort] = useState({ key: 'name', dir: 'asc' })

  return (
    <main className={styles.page}>
      <PageHeader title="Thư viện thành phần" subline="Chỉ dùng khi phát triển (M01) · dữ liệu mẫu" />

      <Section title="Nút bấm">
        <div className={styles.row}>
          <Button variant="primary">Duyệt</Button>
          <Button variant="secondary">Đổi ngày</Button>
          <Button variant="tertiary">Xem tất cả</Button>
          <Button variant="danger">Hủy thực tập…</Button>
          <Button variant="primary" busy busyLabel="Đang lưu…">Lưu</Button>
        </div>
        <div className={styles.row}>
          <Button variant="primary" disabled reasonId="ly-do-khoa">Đánh dấu hoàn thành</Button>
          <span id="ly-do-khoa" className={styles.reason}>Chưa có giảng viên hướng dẫn</span>
        </div>
      </Section>

      <Section title="Trạng thái và cờ">
        <div className={styles.row}>
          <StatusPill tone="waiting">Chờ xét duyệt</StatusPill>
          <StatusPill tone="active">Đang thực tập</StatusPill>
          <StatusPill tone="done">Đã nộp</StatusPill>
          <StatusPill tone="negative">Bị từ chối</StatusPill>
          <StatusPill tone="ended">Đã rút</StatusPill>
        </div>
        <div className={styles.row}>
          <FlagChip tone="waiting">Cần phân công giảng viên</FlagChip>
          <FlagChip tone="ended">Đã hết đợt</FlagChip>
          <FlagChip tone="negative">Quá hạn</FlagChip>
          <FlagChip tone="waiting">Cần chú ý</FlagChip>
        </div>
      </Section>

      <Section title="Trường nhập">
        <div className={styles.form}>
          <TextField label="Vị trí" required defaultValue="Thực tập sinh Phát triển Backend (Java)" />
          <TextField label="Số chỗ" required error="Số chỗ phải từ 1 trở lên." defaultValue="0" />
          <Select label="Kỳ thực tập" required placeholder="Chọn kỳ thực tập" options={[{ value: '1', label: 'HK1 2026–2027' }]} />
          <DateField label="Hạn nộp hồ sơ" required value={date} onChange={setDate} />
          <TextArea label="Mô tả" help="Nội dung hiển thị cho sinh viên." defaultValue="Tham gia phát triển dịch vụ thanh toán." />
          <TextField label="Email trường" readOnly defaultValue="sv.2212345@sims.example.edu" help="Chỉ xem" />
          <TextField label="Mã số sinh viên" disabled defaultValue="2212345" />
        </div>
        <p className={styles.reason}>Giá trị ngày hiện tại (ISO gửi lên máy chủ): <span className="num">{date ?? 'null'}</span></p>
      </Section>

      <Section title="Thông báo">
        <div className={styles.stack}>
          <Notice tone="success">Đã nộp báo cáo tiến độ tuần 13.</Notice>
          <Notice tone="info">Bạn đã đăng xuất.</Notice>
          <Notice tone="warning">Chưa có giảng viên hướng dẫn. Bạn chưa thể gửi báo cáo tiến độ.</Notice>
          <Notice tone="error">Không lưu được. Vui lòng thử lại.</Notice>
          <ErrorSummary title="Chưa lưu được. Vui lòng sửa 2 lỗi:" errors={[{ fieldId: 'x', message: 'Số chỗ phải từ 1 trở lên.' }, { fieldId: 'y', message: 'Hạn nộp hồ sơ phải trước hoặc bằng ngày bắt đầu thực tập.' }]} />
        </div>
      </Section>

      <Section title="Trạng thái khối">
        <div className={styles.stack}>
          <div aria-busy="true" className={styles.row}><Skeleton width={160} height={20} /><Skeleton width={96} /><Skeleton width={240} /></div>
          <EmptyState action={<Button variant="tertiary">Tạo tin thực tập</Button>}>Chưa có tin thực tập nào.</EmptyState>
          <BlockError message="Không tải được danh sách đơn." lastUpdated="09:14" onRetry={() => {}} />
          <ReadOnlyBanner>Đã nộp lúc <span className="num">30/10/2026 14:05</span> · chỉ xem</ReadOnlyBanner>
        </div>
      </Section>

      <Section title="Bảng và bộ lọc">
        <Tabs label="Trạng thái thực tập" items={[
          { to: '/_thu-vien', label: 'Tất cả', count: 3 },
          { to: '/_thu-vien?tab=can-phan-cong', label: 'Cần phân công giảng viên', count: 1 },
        ]} />
        <FilterBar countLabel="3 thực tập" canReset onReset={() => {}}>
          <TextField label="Tìm sinh viên" type="search" placeholder="Tên hoặc MSSV" />
          <Select label="Kỳ thực tập" options={[{ value: '1', label: 'HK1 2026–2027' }, { value: '2', label: 'HK2 2025–2026' }]} />
        </FilterBar>
        <DataTable caption="Danh sách thực tập (mẫu)" columns={COLUMNS} rows={SAMPLE_ROWS} rowKey={(row) => row.id}
          emptyMessage="Chưa có thực tập nào." sort={sort}
          onSort={(key) => setSort((s) => ({ key, dir: s.key === key && s.dir === 'asc' ? 'desc' : 'asc' }))} />
        <h3 className={styles.sub}>Đang tải</h3>
        <DataTable caption="Đang tải" columns={COLUMNS} rowKey={(row) => row.id} loading skeletonRows={2} emptyMessage="" />
        <h3 className={styles.sub}>Trống, lọc không ra kết quả, lỗi</h3>
        <DataTable caption="Trống" columns={COLUMNS} rows={[]} rowKey={(row) => row.id} emptyMessage="Chưa có thực tập nào." />
        <DataTable caption="Lọc rỗng" columns={COLUMNS} rows={[]} rowKey={(row) => row.id} filtered onClearFilters={() => {}} emptyMessage="" />
        <DataTable caption="Lỗi" columns={COLUMNS} rowKey={(row) => row.id} error="Không tải được danh sách thực tập." onRetry={() => {}} emptyMessage="" />
      </Section>

      <Section title="Hộp xác nhận">
        <div className={styles.row}>
          <Button variant="danger" onClick={() => setDialog('cancel')}>Hủy thực tập…</Button>
          <Button variant="secondary" onClick={() => setDialog('refuse')}>Duyệt (bị từ chối)</Button>
        </div>
        <ConfirmDialog open={dialog === 'cancel'} title="Hủy thực tập của Trần Thị Bảo Ngọc?"
          confirmLabel="Hủy thực tập" busyLabel="Đang hủy…" danger reasonLabel="Lý do" reasonRequired
          onConfirm={async () => setDialog(null)} onClose={() => setDialog(null)}>
          Thực tập sẽ chuyển sang Đã hủy và không tính vào giới hạn một thực tập mỗi kỳ hay số chỗ của tin.
        </ConfirmDialog>
        <ConfirmDialog open={dialog === 'refuse'} title="Duyệt đơn của Lê Minh Khang?" confirmLabel="Duyệt" busyLabel="Đang duyệt…"
          onConfirm={async () => { throw new ApiError(422, 'ACTIVE_PLACEMENT_IN_TERM', 'Sinh viên đã có một thực tập còn hiệu lực trong kỳ HK1 2026–2027.') }}
          onClose={() => setDialog(null)}>
          Vị trí Thực tập sinh Phát triển Backend (Java) tại Công ty CP Phần mềm Sông Xanh.
        </ConfirmDialog>
      </Section>
    </main>
  )
}
