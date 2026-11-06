import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { listTerms, setTermStatus } from '../../api/terms.js'
import { Button, ButtonLink } from '../../components/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { DataTable } from '../../components/DataTable.jsx'
import { Notice } from '../../components/Notice.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { StatusPill } from '../../components/StatusPill.jsx'
import { formatDateRange } from '../../lib/format.js'
import styles from '../postings/postings.module.css'

/** K-08 / FR-79: status and intake dates are independent; closed rows stay editable and readable. */
export function TermsPage() {
  const client = useQueryClient(), location = useLocation()
  const query = useQuery({ queryKey: ['terms', 'all'], queryFn: () => listTerms() })
  const [selected, setSelected] = useState(null)
  const [notice, setNotice] = useState('')
  async function change() {
    const status = selected.status === 'OPEN' ? 'CLOSED' : 'OPEN'
    await setTermStatus(selected.id, status, selected.version)
    setNotice(`Đã ${status === 'OPEN' ? 'mở' : 'đóng'} kỳ ${selected.name}.`); setSelected(null)
    await Promise.all(['terms', 'postings', 'applications', 'placements'].map((key) => client.invalidateQueries({ queryKey: [key] })))
  }
  return <div className={styles.page}>
    <PageHeader title="Quản lý kỳ thực tập" actions={<ButtonLink to="/dpv/ky/moi" variant="primary">Tạo kỳ thực tập</ButtonLink>} />
    {(notice || location.state?.notice) && <Notice tone="success">{notice || location.state.notice}</Notice>}
    <DataTable caption="Kỳ thực tập" rows={query.data} rowKey={(t) => t.id} loading={query.isPending}
      error={query.isError ? 'Không tải được danh sách kỳ thực tập.' : undefined} onRetry={() => query.refetch()} emptyMessage="Chưa có kỳ thực tập nào."
      columns={[
        { key: 'name', header: 'Tên kỳ', render: (t) => <Link to={`/dpv/ky/${t.id}/sua`}>{t.name}</Link> },
        { key: 'period', header: 'Thời gian', numeric: true, render: (t) => formatDateRange(t.startDate, t.endDate) },
        { key: 'window', header: 'Thời gian nhận đơn', numeric: true, render: (t) => formatDateRange(t.applicationOpenDate, t.applicationCloseDate) },
        { key: 'status', header: 'Trạng thái', render: (t) => <StatusPill tone={t.status === 'OPEN' ? 'active' : 'ended'}>{t.status === 'OPEN' ? 'Đang mở' : 'Đã đóng'}</StatusPill> },
        { key: 'action', header: 'Thao tác', render: (t) => <span className={styles.inlineActions}>
          <Link to={`/dpv/ky/${t.id}/sua`} aria-label={`Sửa kỳ ${t.name}`}>Sửa</Link>
          <Button variant="tertiary" onClick={() => setSelected(t)} aria-label={`${t.status === 'OPEN' ? 'Đóng' : 'Mở'} kỳ ${t.name}`}>{t.status === 'OPEN' ? 'Đóng kỳ' : 'Mở kỳ'}</Button>
        </span> },
      ]} />
    <ConfirmDialog open={Boolean(selected)} title={`${selected?.status === 'OPEN' ? 'Đóng' : 'Mở'} kỳ ${selected?.name ?? ''}?`}
      confirmLabel={selected?.status === 'OPEN' ? 'Đóng kỳ' : 'Mở kỳ'} busyLabel="Đang lưu…" onConfirm={change} onClose={() => setSelected(null)}>
      {selected?.status === 'OPEN' ? 'Kỳ đã đóng không nhận tin và đơn mới; dữ liệu vẫn xem được. Các đơn đang chờ và thực tập hiện có được giữ nguyên.'
        : 'Kỳ sẽ xuất hiện lại cho sinh viên và doanh nghiệp. Việc ứng tuyển vẫn theo thời gian nhận đơn của kỳ và hạn nộp của từng tin.'}
    </ConfirmDialog>
  </div>
}
