import { useState } from 'react'
import { Link } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { listApplications, withdrawApplication } from '../../api/applications.js'
import { Button, ButtonLink } from '../../components/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { DataTable } from '../../components/DataTable.jsx'
import { Notice } from '../../components/Notice.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { StatusPill } from '../../components/StatusPill.jsx'
import { formatDateTime } from '../../lib/format.js'
import { APPLICATION_STATUS } from './applicationLabels.js'
import styles from './applications.module.css'

/**
 * S-05 Đơn ứng tuyển của tôi (FR-22; FR-23 Should). The Student's own applications in Open terms, with status,
 * decision date and decision note. "Rút đơn" only on Chờ xét duyệt rows; the server refuses it on any other.
 */
export function MyApplicationsPage() {
  const queryClient = useQueryClient()
  const list = useQuery({ queryKey: ['applications', 'own'], queryFn: () => listApplications({ size: 100 }) })
  const [withdrawing, setWithdrawing] = useState(null)
  const [notice, setNotice] = useState('')

  async function withdraw() {
    const target = withdrawing
    try {
      await withdrawApplication(target.id, target.version)
    } catch (error) {
      await list.refetch() // e.g. decided a moment ago: the row then shows its new status
      throw error
    }
    await queryClient.invalidateQueries({ queryKey: ['applications'] })
    await queryClient.invalidateQueries({ queryKey: ['postings'] })
    setWithdrawing(null)
    setNotice(`Đã rút đơn ứng tuyển “${target.posting.title}”. Trạng thái: Đã rút.`)
  }

  const columns = [
    {
      key: 'posting', header: 'Vị trí / doanh nghiệp', render: (a) => (
        <span className={styles.titleCell}>
          <Link to={`/sv/tin/${a.posting.id}`}>{a.posting.title}</Link>
          <span className={styles.sub}>{a.posting.companyName}</span>
        </span>
      ),
    },
    { key: 'term', header: 'Kỳ thực tập', render: (a) => a.term.name },
    { key: 'submitted', header: 'Ngày nộp', numeric: true, render: (a) => formatDateTime(a.submittedAt) },
    { key: 'status', header: 'Trạng thái', render: (a) => <StatusPill tone={APPLICATION_STATUS[a.status].tone}>{APPLICATION_STATUS[a.status].label}</StatusPill> },
    { key: 'decided', header: 'Ngày quyết định', numeric: true, render: (a) => formatDateTime(a.decidedAt) },
    { key: 'note', header: 'Ghi chú quyết định', render: (a) => <span className={styles.noteCell}>{a.decisionNote ?? '—'}</span> },
    {
      key: 'action', header: 'Thao tác', align: 'end', render: (a) => a.status === 'PENDING'
        ? <Button variant="tertiary" onClick={() => { setNotice(''); setWithdrawing(a) }} aria-label={`Rút đơn ${a.posting.title}`}>Rút đơn</Button>
        : null,
    },
  ]

  return (
    <div className={styles.page}>
      <PageHeader title="Đơn ứng tuyển của tôi"
        subline={list.data ? <span><span className="num">{list.data.total}</span> đơn trong kỳ đang mở</span> : undefined}
        actions={<ButtonLink to="/sv/tin">Xem tin thực tập</ButtonLink>} />
      {notice && <Notice tone="success">{notice}</Notice>}
      <DataTable
        caption="Đơn ứng tuyển của tôi"
        columns={columns}
        rows={list.data?.items}
        rowKey={(a) => a.id}
        loading={list.isPending}
        error={list.isError ? 'Không tải được danh sách đơn ứng tuyển.' : undefined}
        onRetry={() => list.refetch()}
        emptyMessage="Bạn chưa có đơn ứng tuyển nào."
        emptyAction={<Link to="/sv/tin">Xem tin thực tập</Link>}
      />
      <ConfirmDialog open={Boolean(withdrawing)} title={withdrawing ? `Rút đơn ứng tuyển “${withdrawing.posting.title}”?` : ''}
        confirmLabel="Rút đơn" busyLabel="Đang rút…" danger onConfirm={withdraw} onClose={() => setWithdrawing(null)}>
        Đơn sẽ chuyển sang Đã rút và không thể ứng tuyển lại tin này.
      </ConfirmDialog>
    </div>
  )
}
