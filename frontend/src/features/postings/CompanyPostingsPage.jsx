import { Link, useLocation, useSearchParams } from 'react-router'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { listPostings, postingCounts } from '../../api/postings.js'
import { ButtonLink } from '../../components/Button.jsx'
import { DataTable } from '../../components/DataTable.jsx'
import { Notice } from '../../components/Notice.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { StatusPill } from '../../components/StatusPill.jsx'
import { Tabs } from '../../components/Tabs.jsx'
import { formatDate } from '../../lib/format.js'
import { POSTING_STATUS, statusFromSlug } from './postingLabels.js'
import { ClosePostingAction } from './ClosePostingAction.jsx'
import styles from './postings.module.css'

const TAB_ORDER = ['PENDING', 'PUBLISHED', 'REJECTED', 'CLOSED']

/** C-02 Tin thực tập của tôi (FR-11): the company's own postings with status and rejection reason. */
export function CompanyPostingsPage() {
  const [params] = useSearchParams()
  const location = useLocation()
  const [notice, setNotice] = useState('')
  const status = statusFromSlug(params.get('trang-thai'))
  const counts = useQuery({ queryKey: ['postings', 'counts'], queryFn: postingCounts })
  const list = useQuery({ queryKey: ['postings', 'list', status], queryFn: () => listPostings({ status }) })
  const total = counts.data ? Object.values(counts.data).reduce((sum, n) => sum + n, 0) : undefined

  const columns = [
    {
      key: 'title', header: 'Vị trí', render: (p) => (
        <span className={styles.titleCell}>
          <Link to={`/dn/tin/${p.id}`}>{p.title}</Link>
          <span className={styles.sub}>{p.location}</span>
        </span>
      ),
    },
    { key: 'term', header: 'Kỳ thực tập', render: (p) => p.term.name },
    { key: 'slots', header: 'Số chỗ', numeric: true },
    { key: 'deadline', header: 'Hạn nộp hồ sơ', numeric: true, render: (p) => formatDate(p.applicationDeadline) },
    { key: 'status', header: 'Trạng thái', render: (p) => <StatusPill tone={POSTING_STATUS[p.status].tone}>{POSTING_STATUS[p.status].label}</StatusPill> },
    { key: 'reason', header: 'Lý do từ chối', render: (p) => <span className={styles.reasonCell}>{p.rejectionReason ?? '—'}</span> },
    {
      key: 'action', header: 'Thao tác', align: 'end', render: (p) => (p.status === 'PENDING' || p.status === 'REJECTED')
        ? <Link to={`/dn/tin/${p.id}/sua`} aria-label={`Sửa tin ${p.title}`}>Sửa</Link>
        : p.status === 'PUBLISHED' ? <ClosePostingAction posting={p} onClosed={setNotice} /> : <span className={styles.sub}>—</span>,
    },
  ]

  return (
    <div className={styles.page}>
      <PageHeader
        title="Tin thực tập của tôi"
        subline={total === undefined ? undefined : <span className="num">{total} tin</span>}
        actions={<ButtonLink variant="primary" to="/dn/tin/moi">Tạo tin thực tập</ButtonLink>}
      />
      {location.state?.notice && <Notice tone="success">{location.state.notice}</Notice>}
      {notice && <Notice tone="success">{notice}</Notice>}
      <Tabs label="Lọc theo trạng thái" items={[
        { to: '/dn/tin', label: 'Tất cả', count: total },
        ...TAB_ORDER.map((s) => ({ to: `/dn/tin?trang-thai=${POSTING_STATUS[s].slug}`, label: POSTING_STATUS[s].label, count: counts.data?.[s] })),
      ]} />
      <DataTable
        caption="Tin thực tập của doanh nghiệp"
        columns={columns}
        rows={list.data?.items}
        rowKey={(p) => p.id}
        loading={list.isPending}
        error={list.isError ? 'Không tải được danh sách tin thực tập.' : undefined}
        onRetry={() => list.refetch()}
        emptyMessage={status ? `Không có tin nào ở trạng thái ${POSTING_STATUS[status].label}.` : 'Chưa có tin thực tập nào.'}
        emptyAction={status ? undefined : <Link to="/dn/tin/moi">Tạo tin thực tập</Link>}
      />
    </div>
  )
}
