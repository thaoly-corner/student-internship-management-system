import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { listPostings, postingCounts } from '../../api/postings.js'
import { listTerms } from '../../api/terms.js'
import { Select } from '../../components/Select.jsx'
import { Button } from '../../components/Button.jsx'
import { Notice } from '../../components/Notice.jsx'
import { BlockError } from '../../components/States.jsx'
import { Pagination, pageFromParams } from '../../components/Pagination.jsx'
import { ClosePostingAction } from './ClosePostingAction.jsx'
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
  const [notice, setNotice] = useState('')
  const termId = params.get('ky') ?? ''
  const page = pageFromParams(params)
  const filtered = Boolean(q || termId)
  const terms = useQuery({ queryKey: ['terms', 'all'], queryFn: () => listTerms() })
  const counts = useQuery({ queryKey: ['postings', 'counts', termId], queryFn: () => postingCounts({ termId }) })
  const list = useQuery({ queryKey: ['postings', 'list', status, q, termId, page], queryFn: () => listPostings({ status, q, termId, page }) })
  const total = counts.data ? Object.values(counts.data).reduce((sum, n) => sum + n, 0) : undefined

  function applySearch(event) {
    event.preventDefault()
    const next = new URLSearchParams(params)
    if (search.trim()) next.set('q', search.trim())
    else next.delete('q')
    next.delete('trang')
    setParams(next)
  }
  function reset() { setSearch(''); const next = new URLSearchParams(params); ['q', 'ky', 'trang'].forEach((key) => next.delete(key)); setParams(next) }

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
    { key: 'action', header: 'Thao tác', render: (p) => p.status === 'PUBLISHED' ? <ClosePostingAction posting={p} onClosed={setNotice} /> : '—' },
  ]

  const withQuery = (slugValue) => {
    const next = new URLSearchParams()
    if (slugValue) next.set('trang-thai', slugValue)
    if (q) next.set('q', q)
    if (termId) next.set('ky', termId)
    const s = next.toString()
    return `/dpv/tin${s ? `?${s}` : ''}`
  }

  return (
    <div className={styles.page}>
      <PageHeader title="Duyệt tin thực tập"
        subline={counts.data ? <span className="num">{counts.data.PENDING} tin chờ duyệt</span> : undefined} />
      {notice && <Notice tone="success">{notice}</Notice>}
      <Tabs label="Lọc theo trạng thái" items={[
        ...TAB_ORDER.map((s) => ({ to: withQuery(s === 'PENDING' ? null : POSTING_STATUS[s].slug), label: POSTING_STATUS[s].label, count: counts.data?.[s] })),
        { to: withQuery('tat-ca'), label: 'Tất cả', count: total },
      ]} />
      <form onSubmit={applySearch}>
        <FilterBar countLabel={list.data ? `${list.data.total} tin` : undefined} canReset={filtered} onReset={reset}>
          <Select label="Kỳ thực tập" placeholder="Tất cả các kỳ" value={termId} disabled={terms.isPending || terms.isError}
            options={(terms.data ?? []).map((t) => ({ value: String(t.id), label: t.status === 'CLOSED' ? `${t.name} (đã đóng)` : t.name }))}
            onChange={(e) => { const next = new URLSearchParams(params); if (e.target.value) next.set('ky', e.target.value); else next.delete('ky'); next.delete('trang'); setParams(next) }} />
          <TextField label="Tìm theo vị trí hoặc doanh nghiệp" type="search" value={search}
            onChange={(event) => setSearch(event.target.value)} />
          <Button type="submit">Tìm kiếm</Button>
        </FilterBar>
      </form>
      {terms.isError && <BlockError message="Không tải được bộ lọc kỳ thực tập." onRetry={() => terms.refetch()} />}
      <DataTable
        caption="Tin thực tập cần duyệt"
        columns={columns}
        rows={list.data?.items}
        rowKey={(p) => p.id}
        loading={list.isPending}
        error={list.isError ? 'Không tải được danh sách tin thực tập.' : undefined}
        onRetry={() => list.refetch()}
        filtered={filtered}
        onClearFilters={reset}
        emptyMessage={status === 'PENDING' ? 'Không có tin nào chờ duyệt.' : 'Không có tin nào ở trạng thái này.'}
      />
      {list.data && <Pagination {...list.data} onPage={(p) => { const next = new URLSearchParams(params); next.set('trang', String(p + 1)); setParams(next) }} />}
    </div>
  )
}
