import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { applicationCounts, listApplications } from '../../api/applications.js'
import { listPostings } from '../../api/postings.js'
import { listTerms } from '../../api/terms.js'
import { DataTable } from '../../components/DataTable.jsx'
import { FilterBar } from '../../components/FilterBar.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { Select } from '../../components/Select.jsx'
import { FlagChip, StatusPill } from '../../components/StatusPill.jsx'
import { Tabs } from '../../components/Tabs.jsx'
import { TextField } from '../../components/TextField.jsx'
import { formatDateTime } from '../../lib/format.js'
import { APPLICATION_STATUS, APPLICATION_TAB_ORDER, applicationStatusFromSlug } from './applicationLabels.js'
import styles from './applications.module.css'

const FILTER_KEYS = ['ky', 'tin', 'sv']

/**
 * K-03 Danh sách đơn ứng tuyển (FR-24; FR-80 Should). Tabs by status (Chờ xét duyệt by default, oldest first) and
 * filters by term, posting and student (name or MSSV), all in the URL. The flag column shows BR2 (PA-04).
 */
export function ApplicationsListPage() {
  const [params, setParams] = useSearchParams()
  const slug = params.get('trang-thai')
  const status = slug === 'tat-ca' ? null : applicationStatusFromSlug(slug, 'PENDING')
  const termId = params.get('ky') ?? ''
  const postingId = params.get('tin') ?? ''
  const student = params.get('sv') ?? ''
  const [search, setSearch] = useState(student)
  const filtered = Boolean(termId || postingId || student)

  const terms = useQuery({ queryKey: ['terms', 'all'], queryFn: () => listTerms() })
  const postings = useQuery({ queryKey: ['postings', 'list', 'options'], queryFn: () => listPostings({ size: 100 }) })
  const counts = useQuery({ queryKey: ['applications', 'counts', termId], queryFn: () => applicationCounts(termId) })
  const list = useQuery({
    queryKey: ['applications', 'list', status, termId, postingId, student],
    queryFn: () => listApplications({ status, termId, postingId, student }),
  })
  const total = counts.data ? Object.values(counts.data).reduce((sum, n) => sum + n, 0) : undefined

  // Applications exist only for postings that were published; a term filter narrows the posting choices too.
  const postingOptions = useMemo(() => (postings.data?.items ?? [])
    .filter((p) => p.status === 'PUBLISHED' || p.status === 'CLOSED')
    .filter((p) => !termId || String(p.term.id) === termId)
    .map((p) => ({ value: String(p.id), label: `${p.title} · ${p.company.name}` })), [postings.data, termId])

  function setParam(key, value) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key === 'ky') next.delete('tin')
    setParams(next)
  }

  function reset() {
    setSearch('')
    const next = new URLSearchParams(params)
    FILTER_KEYS.forEach((key) => next.delete(key))
    setParams(next)
  }

  const tabTo = (slugValue) => {
    const next = new URLSearchParams()
    if (slugValue) next.set('trang-thai', slugValue)
    FILTER_KEYS.forEach((key) => params.get(key) && next.set(key, params.get(key)))
    const s = next.toString()
    return `/dpv/don${s ? `?${s}` : ''}`
  }

  const columns = [
    {
      key: 'student', header: 'Sinh viên', render: (a) => (
        <span className={styles.titleCell}>
          <Link to={`/dpv/don/${a.id}`}>{a.student.fullName}</Link>
          <span className={`${styles.sub} num`}>{a.student.studentCode ?? '—'}</span>
        </span>
      ),
    },
    {
      key: 'posting', header: 'Tin thực tập / doanh nghiệp', render: (a) => (
        <span className={styles.titleCell}>{a.posting.title}<span className={styles.sub}>{a.posting.companyName}</span></span>
      ),
    },
    { key: 'term', header: 'Kỳ thực tập', render: (a) => a.term.name },
    { key: 'submitted', header: 'Ngày nộp', numeric: true, render: (a) => formatDateTime(a.submittedAt) },
    { key: 'status', header: 'Trạng thái', render: (a) => <StatusPill tone={APPLICATION_STATUS[a.status].tone}>{APPLICATION_STATUS[a.status].label}</StatusPill> },
    { key: 'flag', header: 'Lưu ý', render: (a) => a.hasPlacementInTerm ? <FlagChip tone="ended">Đã có thực tập trong kỳ</FlagChip> : null },
  ]

  return (
    <div className={styles.page}>
      <PageHeader title="Đơn ứng tuyển"
        subline={counts.data ? <span><span className="num">{counts.data.PENDING}</span> đơn chờ xét duyệt</span> : undefined} />
      <Tabs label="Lọc theo trạng thái" items={[
        ...APPLICATION_TAB_ORDER.map((s) => ({ to: tabTo(s === 'PENDING' ? null : APPLICATION_STATUS[s].slug), label: APPLICATION_STATUS[s].label, count: counts.data?.[s] })),
        { to: tabTo('tat-ca'), label: 'Tất cả', count: total },
      ]} />
      <form onSubmit={(event) => { event.preventDefault(); setParam('sv', search.trim()) }}>
        <FilterBar countLabel={list.data ? `${list.data.total} đơn` : undefined} canReset={filtered} onReset={reset}>
          <Select label="Kỳ thực tập" className={styles.filterSelect} value={termId} placeholder="Tất cả các kỳ"
            options={(terms.data ?? []).map((t) => ({ value: String(t.id), label: t.status === 'CLOSED' ? `${t.name} (đã đóng)` : t.name }))}
            onChange={(event) => setParam('ky', event.target.value)} />
          <Select label="Tin thực tập" className={styles.filterSelect} value={postingId} placeholder="Tất cả các tin"
            options={postingOptions} onChange={(event) => setParam('tin', event.target.value)} />
          <TextField label="Sinh viên (họ tên hoặc MSSV)" type="search" value={search}
            onChange={(event) => setSearch(event.target.value)} />
        </FilterBar>
      </form>
      <DataTable
        caption="Đơn ứng tuyển"
        columns={columns}
        rows={list.data?.items}
        rowKey={(a) => a.id}
        loading={list.isPending}
        error={list.isError ? 'Không tải được danh sách đơn ứng tuyển.' : undefined}
        onRetry={() => list.refetch()}
        filtered={filtered}
        onClearFilters={reset}
        emptyMessage={status === 'PENDING' ? 'Không có đơn nào chờ xét duyệt.' : 'Không có đơn nào ở trạng thái này.'}
      />
    </div>
  )
}
