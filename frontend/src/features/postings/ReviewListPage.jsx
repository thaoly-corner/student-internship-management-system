import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { listPostings, postingCounts } from '../../api/postings.js'
import { DataTable } from '../../components/DataTable.jsx'
import { FilterBar } from '../../components/FilterBar.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { StatusPill } from '../../components/StatusPill.jsx'
import { Tabs } from '../../components/Tabs.jsx'
import { TextField } from '../../components/TextField.jsx'
import { formatDate, formatDateTime } from '../../lib/format.js'
import { POSTING_STATUS, statusFromSlug } from './postingLabels.js'
import styles from './postings.module.css'

const TAB_ORDER = ['PENDING', 'PUBLISHED', 'REJECTED', 'CLOSED']

/** K-02 Duyệt tin thực tập, list (FR-12): postings by status, oldest submission first; Chờ duyệt by default. */
export function ReviewListPage() {
  const [params, setParams] = useSearchParams()
  const slug = params.get('trang-thai')
  const status = slug === 'tat-ca' ? null : statusFromSlug(slug, 'PENDING')
  const q = params.get('q') ?? ''
  const [search, setSearch] = useState(q)
  const counts = useQuery({ queryKey: ['postings', 'counts'], queryFn: postingCounts })
  const list = useQuery({ queryKey: ['postings', 'list', status, q], queryFn: () => listPostings({ status, q }) })
  const total = counts.data ? Object.values(counts.data).reduce((sum, n) => sum + n, 0) : undefined

  function applySearch(event) {
    event.preventDefault()
    const next = new URLSearchParams(params)
    if (search.trim()) next.set('q', search.trim())
    else next.delete('q')
    setParams(next)
  }

  const columns = [
    {
      key: 'title', header: 'Vị trí / doanh nghiệp', render: (p) => (
        <span className={styles.titleCell}>
          <Link to={`/dpv/tin/${p.id}`}>{p.title}</Link>
          <span className={styles.sub}>{p.company.name}</span>
        </span>
      ),
    },
    { key: 'term', header: 'Kỳ thực tập', render: (p) => p.term.name },
    { key: 'slots', header: 'Số chỗ', numeric: true },
    { key: 'deadline', header: 'Hạn nộp hồ sơ', numeric: true, render: (p) => formatDate(p.applicationDeadline) },
    { key: 'submitted', header: 'Ngày gửi duyệt', numeric: true, render: (p) => formatDateTime(p.submittedAt) },
    { key: 'status', header: 'Trạng thái', render: (p) => <StatusPill tone={POSTING_STATUS[p.status].tone}>{POSTING_STATUS[p.status].label}</StatusPill> },
  ]

  const withQuery = (slugValue) => {
    const next = new URLSearchParams()
    if (slugValue) next.set('trang-thai', slugValue)
    if (q) next.set('q', q)
    const s = next.toString()
    return `/dpv/tin${s ? `?${s}` : ''}`
  }

  return (
    <div className={styles.page}>
      <PageHeader title="Duyệt tin thực tập"
        subline={counts.data ? <span className="num">{counts.data.PENDING} tin chờ duyệt</span> : undefined} />
      <Tabs label="Lọc theo trạng thái" items={[
        ...TAB_ORDER.map((s) => ({ to: withQuery(s === 'PENDING' ? null : POSTING_STATUS[s].slug), label: POSTING_STATUS[s].label, count: counts.data?.[s] })),
        { to: withQuery('tat-ca'), label: 'Tất cả', count: total },
      ]} />
      <form onSubmit={applySearch}>
        <FilterBar countLabel={list.data ? `${list.data.total} tin` : undefined} canReset={Boolean(q)}
          onReset={() => { setSearch(''); const next = new URLSearchParams(params); next.delete('q'); setParams(next) }}>
          <TextField label="Tìm theo vị trí hoặc doanh nghiệp" type="search" value={search}
            onChange={(event) => setSearch(event.target.value)} />
        </FilterBar>
      </form>
      <DataTable
        caption="Tin thực tập cần duyệt"
        columns={columns}
        rows={list.data?.items}
        rowKey={(p) => p.id}
        loading={list.isPending}
        error={list.isError ? 'Không tải được danh sách tin thực tập.' : undefined}
        onRetry={() => list.refetch()}
        filtered={Boolean(q)}
        onClearFilters={() => { setSearch(''); const next = new URLSearchParams(params); next.delete('q'); setParams(next) }}
        emptyMessage={status === 'PENDING' ? 'Không có tin nào chờ duyệt.' : 'Không có tin nào ở trạng thái này.'}
      />
    </div>
  )
}
