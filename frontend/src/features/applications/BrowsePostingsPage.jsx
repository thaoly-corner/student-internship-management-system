import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { listPostings } from '../../api/postings.js'
import { listTerms } from '../../api/terms.js'
import { DataTable } from '../../components/DataTable.jsx'
import { FilterBar } from '../../components/FilterBar.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { Select } from '../../components/Select.jsx'
import { StatusPill } from '../../components/StatusPill.jsx'
import { TextField } from '../../components/TextField.jsx'
import { formatDate } from '../../lib/format.js'
import { WORK_MODE, WORK_MODE_OPTIONS } from '../postings/postingLabels.js'
import { CLOSED_BY_DATE, WORK_MODE_SLUG, workModeFromSlug } from './applicationLabels.js'
import styles from './applications.module.css'

/**
 * S-03 Danh sách tin thực tập (FR-16; FR-17 Should filters). The server lists only Published postings of Open terms
 * (FR-13) and marks each with the Student's own application and whether applying is still possible (PA-31).
 * Filters live in the URL: ?q=…&dn=<companyId>&hinh-thuc=tu-xa.
 */
export function BrowsePostingsPage() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const companyId = params.get('dn') ?? ''
  const termId = params.get('ky') ?? ''
  const workMode = workModeFromSlug(params.get('hinh-thuc'))
  const [search, setSearch] = useState(q)
  const filtered = Boolean(q || companyId || workMode || termId)

  const terms = useQuery({ queryKey: ['terms', 'open'], queryFn: () => listTerms() })
  // The unfiltered list gives the company choices (and is the same request as the page without filters).
  const all = useQuery({ queryKey: ['postings', 'student', 'all'], queryFn: () => listPostings({ size: 100 }) })
  const list = useQuery({
    queryKey: ['postings', 'student', q, companyId, workMode, termId],
    queryFn: () => listPostings({ q, companyId, workMode, termId, size: 100 }),
    enabled: filtered,
  })
  const shown = filtered ? list : all

  const companies = useMemo(() => {
    const byId = new Map()
    all.data?.items.forEach((p) => byId.set(String(p.company.id), p.company.name))
    return [...byId].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, 'vi'))
  }, [all.data])

  function setParam(key, value) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next)
  }

  function reset() {
    setSearch('')
    setParams(new URLSearchParams())
  }

  const termNames = terms.data?.map((t) => t.name).join(', ')
  const columns = [
    {
      key: 'title', header: 'Vị trí / doanh nghiệp', render: (p) => (
        <span className={styles.titleCell}>
          <Link to={`/sv/tin/${p.id}`}>{p.title}</Link>
          <span className={styles.sub}>{p.company.name}</span>
        </span>
      ),
    },
    { key: 'place', header: 'Địa điểm / hình thức', render: (p) => <span className={styles.titleCell}>{p.location}<span className={styles.sub}>{WORK_MODE[p.workMode]}</span></span> },
    { key: 'slots', header: 'Số chỗ', numeric: true },
    { key: 'deadline', header: 'Hạn nộp hồ sơ', numeric: true, render: (p) => formatDate(p.applicationDeadline) },
    { key: 'mark', header: 'Trạng thái', render: (p) => <PostingMark posting={p} /> },
  ]

  return (
    <div className={styles.page}>
      <PageHeader title="Tin thực tập"
        subline={all.data ? <span>{termNames ? `Kỳ ${termNames} · ` : ''}<span className="num">{all.data.total}</span> tin đang đăng</span> : undefined} />
      <form onSubmit={(event) => { event.preventDefault(); setParam('q', search.trim()) }}>
        <FilterBar countLabel={shown.data ? `${shown.data.total} tin` : undefined} canReset={filtered} onReset={reset}>
          <Select label="Kỳ thực tập" placeholder="Tất cả kỳ đang mở" value={termId}
            options={(terms.data ?? []).map((t) => ({ value: String(t.id), label: t.name }))} onChange={(e) => setParam('ky', e.target.value)} />
          <TextField label="Tìm theo vị trí, doanh nghiệp hoặc kỹ năng" type="search" value={search}
            onChange={(event) => setSearch(event.target.value)} />
          <Select label="Doanh nghiệp" className={styles.filterSelect} value={companyId} placeholder="Tất cả doanh nghiệp"
            options={companies} onChange={(event) => setParam('dn', event.target.value)} />
          <Select label="Hình thức làm việc" className={styles.filterSelect} value={workMode ?? ''} placeholder="Tất cả hình thức"
            options={WORK_MODE_OPTIONS} onChange={(event) => setParam('hinh-thuc', WORK_MODE_SLUG[event.target.value] ?? '')} />
        </FilterBar>
      </form>
      <DataTable
        caption="Tin thực tập đang đăng"
        columns={columns}
        rows={shown.data?.items}
        rowKey={(p) => p.id}
        loading={shown.isPending}
        error={shown.isError ? 'Không tải được danh sách tin thực tập.' : undefined}
        onRetry={() => shown.refetch()}
        filtered={filtered}
        onClearFilters={reset}
        emptyMessage="Hiện chưa có tin thực tập nào đang đăng."
      />
    </div>
  )
}

/** The S-03 Trạng thái column holds one of three marks only (PAGE-LAYOUTS S-03). */
function PostingMark({ posting }) {
  const student = posting.student
  if (student?.myApplication) return <StatusPill tone="active">Đã ứng tuyển</StatusPill>
  if (student?.applyBlockCode && CLOSED_BY_DATE.has(student.applyBlockCode)) return <StatusPill tone="ended">Đã hết hạn ứng tuyển</StatusPill>
  return null
}
