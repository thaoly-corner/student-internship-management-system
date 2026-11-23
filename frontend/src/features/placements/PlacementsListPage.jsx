import { LifecycleLink } from './LifecyclePage.jsx'
import { CompletionMini, PeriodEndedFlag } from './CompletionSummary.jsx'
import { awaitingComment } from '../../api/progress.js'
import { Link, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { lecturerClasses, listPlacements, placementCompanies } from '../../api/placements.js'
import { listLecturers } from '../../api/people.js'
import { listTerms } from '../../api/terms.js'
import { useSession } from '../../app/session.jsx'
import { DataTable } from '../../components/DataTable.jsx'
import { FilterBar } from '../../components/FilterBar.jsx'
import { Button } from '../../components/Button.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { Pagination, pageFromParams } from '../../components/Pagination.jsx'
import { Select } from '../../components/Select.jsx'
import { TextField } from '../../components/TextField.jsx'
import { Tabs } from '../../components/Tabs.jsx'
import { StatusPill, FlagChip } from '../../components/StatusPill.jsx'
import { BlockError } from '../../components/States.jsx'
import { formatDate, formatDateRange } from '../../lib/format.js'
import { PLACEMENT_STATUS } from '../applications/applicationLabels.js'
import styles from './placements.module.css'

/** K-05, C-04, L-02 (I2 base): the same API applies each role's scope before pagination. */
export function PlacementsListPage() {
  const { user } = useSession()
  const coordinator = user.role === 'COORDINATOR'
  const lecturer = user.role === 'LECTURER'
  const awaiting = useQuery({ queryKey: ['progress', 'awaiting'], queryFn: awaitingComment, enabled: lecturer })
  const root = coordinator ? '/dpv/thuc-tap' : lecturer ? '/gv/sinh-vien' : '/dn/sinh-vien'
  const [params, setParams] = useSearchParams()
  const tab = params.get('nhom') ?? ''
  const filters = { termId: params.get('ky') ?? '', companyId: params.get('dn') ?? '', lecturerId: params.get('gv') ?? '',
    q: params.get('q') ?? '', status: tab === 'da-huy' ? 'CANCELLED' : (lecturer ? params.get('tt') ?? '' : undefined),
    lecturerNeeded: tab === 'can-phan-cong', openRequest: tab === 'yeu-cau-huy', attention: coordinator && tab === 'can-chu-y',
    className: lecturer ? params.get('lop') ?? '' : '', overdue: lecturer && params.get('qua-han') === '1',
    sort: lecturer ? params.get('sx') ?? '' : '', page: pageFromParams(params), size: 20 }
  const classes = useQuery({ queryKey: ['placements', 'classes'], queryFn: lecturerClasses, enabled: lecturer })
  const query = useQuery({ queryKey: ['placements', 'list', user.role, filters], queryFn: () => listPlacements(filters) })
  const terms = useQuery({ queryKey: ['terms', 'all'], queryFn: () => listTerms() })
  const companies = useQuery({ queryKey: ['placements', 'companies'], queryFn: placementCompanies, enabled: coordinator })
  const lecturers = useQuery({ queryKey: ['lecturers'], queryFn: listLecturers, enabled: coordinator })
  const filtered = Boolean(filters.termId || filters.companyId || filters.lecturerId || filters.q || filters.className || filters.overdue || (lecturer && filters.status) || filters.sort)
  function change(key, value) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value); else next.delete(key)
    if (key !== 'trang') next.delete('trang')
    setParams(next)
  }
  function reset() { setParams(tab ? { nhom: tab } : {}) }
  function tabTo(value) {
    const next = new URLSearchParams(params); next.delete('trang')
    if (value) next.set('nhom', value); else next.delete('nhom')
    return `${root}${next.size ? `?${next}` : ''}`
  }
  const columns = [
    { key: 'student', header: 'Sinh viên', render: (p) => <span className={styles.titleCell}>
      {coordinator ? <Link to={`/dpv/thuc-tap/${p.id}`}>{p.student.fullName}</Link>
        : lecturer ? <Link to={`/sinh-vien/${p.student.id}`}>{p.student.fullName}</Link> : p.student.fullName}
      <span className={`${styles.sub} num`}>{p.student.studentCode ?? '—'} · {p.code}</span>
    </span> },
    { key: 'posting', header: 'Doanh nghiệp / vị trí', render: (p) => <span className={styles.titleCell}>{p.company.name}<span className={styles.sub}>{p.posting.name}</span></span> },
    { key: 'term', header: 'Kỳ thực tập', render: (p) => p.term.name },
    { key: 'lecturer', header: 'Giảng viên hướng dẫn', render: (p) => p.lecturer?.name ?? (p.status === 'CANCELLED' ? '—' : <FlagChip tone="waiting">Cần phân công giảng viên</FlagChip>) },
    { key: 'date', header: coordinator ? 'Ngày kết thúc dự kiến' : 'Thời gian', numeric: true,
      render: (p) => coordinator ? formatDate(p.plannedEndDate) : formatDateRange(p.startDate, p.plannedEndDate) },
    { key: 'status', header: 'Trạng thái', render: (p) => <span className={styles.status}><StatusPill tone={PLACEMENT_STATUS[p.status].tone}>{PLACEMENT_STATUS[p.status].label}</StatusPill><PeriodEndedFlag placement={p} />{p.overdueMilestones && <FlagChip tone="negative">Quá hạn</FlagChip>}</span> },
    // FR-62: which of the four completion conditions are missing, per row (K-05, L-02, C-04).
    { key: 'completion', header: 'Điều kiện hoàn tất', render: (p) => <CompletionMini placement={p} /> },
    ...(lecturer ? [
      { key: 'awaiting', header: 'Báo cáo chờ nhận xét', numeric: true, render: (p) => {
        const waiting = awaiting.data?.filter((a) => a.placementId === p.id) ?? []
        return awaiting.isPending ? '…' : waiting.length
          ? <Link to={`/thuc-tap/${p.id}/bao-cao/${waiting[0].weekNumber}`} aria-label={`${waiting.length} báo cáo chờ nhận xét của ${p.student.fullName}`}>{waiting.length}</Link>
          : '0'
      } },
      { key: 'links', header: 'Thao tác', align: 'end', render: (p) => (
        <span className={styles.inlineActions}>
          <Link to={`/gv/thuc-tap/${p.id}/moc`} aria-label={`Mốc công việc của ${p.student.fullName}`}>Mốc công việc</Link>
          <Link to={`/gv/thuc-tap/${p.id}/bao-cao`} aria-label={`Báo cáo tiến độ của ${p.student.fullName}`}>Báo cáo</Link>
          <LifecycleLink id={p.id} name={p.student.fullName} />
          <Link to={`/gv/thuc-tap/${p.id}/danh-gia`} aria-label={`Đánh giá ${p.student.fullName}`}>Đánh giá</Link>
        </span>) }] : []),
    ...(!coordinator && !lecturer ? [{ key: 'evaluation', header: 'Thao tác', align: 'end', render: (p) => <span className={styles.inlineActions}><Link to={`/dn/thuc-tap/${p.id}/danh-gia`} aria-label={`Đánh giá ${p.student.fullName}`}>Đánh giá</Link><LifecycleLink id={p.id} name={p.student.fullName} /></span> }] : []),
  ]
  return <div className={styles.page}>
    <PageHeader title={coordinator ? 'Danh sách thực tập' : lecturer ? 'Sinh viên hướng dẫn' : 'Sinh viên thực tập tại công ty'} />
    {coordinator && <Tabs label="Nhóm thực tập" items={[{ to: tabTo(''), label: 'Tất cả' }, { to: tabTo('can-phan-cong'), label: 'Cần phân công giảng viên' }, { to: tabTo('can-chu-y'), label: 'Cần chú ý' }, { to: tabTo('yeu-cau-huy'), label: 'Yêu cầu hủy đang mở' }, { to: tabTo('da-huy'), label: 'Đã hủy' }]} />}
    <form onSubmit={(event) => { event.preventDefault(); change('q', new FormData(event.currentTarget).get('q').trim()) }}>
      <FilterBar countLabel={query.data ? `${query.data.total} thực tập` : undefined} canReset={filtered} onReset={reset}>
        <Select label="Kỳ thực tập" value={filters.termId} placeholder="Tất cả các kỳ" options={(terms.data ?? []).map((t) => ({ value: String(t.id), label: t.name }))}
          onChange={(e) => change('ky', e.target.value)} disabled={terms.isPending || terms.isError} />
        {coordinator && <>
          <Select label="Doanh nghiệp" value={filters.companyId} placeholder="Tất cả doanh nghiệp" className={styles.filterSelect}
            options={(companies.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))} onChange={(e) => change('dn', e.target.value)} disabled={companies.isPending || companies.isError} />
          <Select label="Giảng viên" value={filters.lecturerId} placeholder="Tất cả giảng viên" className={styles.filterSelect}
            options={(lecturers.data ?? []).map((l) => ({ value: String(l.id), label: l.fullName }))} onChange={(e) => change('gv', e.target.value)} disabled={lecturers.isPending || lecturers.isError} />
        </>}
        {lecturer && <>
          <Select label="Lớp" value={filters.className} placeholder="Tất cả các lớp" className={styles.filterSelect}
            options={(classes.data ?? []).map((c) => ({ value: c, label: c }))} onChange={(e) => change('lop', e.target.value)} disabled={classes.isPending || classes.isError} />
          <Select label="Trạng thái" value={filters.status} placeholder="Tất cả trạng thái"
            options={Object.entries(PLACEMENT_STATUS).map(([value, s]) => ({ value, label: s.label }))} onChange={(e) => change('tt', e.target.value)} />
          <Select label="Mốc công việc" value={filters.overdue ? '1' : ''} placeholder="Tất cả"
            options={[{ value: '1', label: 'Có mốc quá hạn' }]} onChange={(e) => change('qua-han', e.target.value)} />
          <Select label="Sắp xếp" value={filters.sort} placeholder="Mới duyệt trước"
            options={[{ value: 'ten', label: 'Theo tên sinh viên' }, { value: 'lop', label: 'Theo lớp' }, { value: 'trang-thai', label: 'Theo trạng thái' }]} onChange={(e) => change('sx', e.target.value)} />
        </>}
        <TextField key={filters.q} label="Tìm thực tập" name="q" type="search" defaultValue={filters.q} maxLength={200} placeholder="Họ tên, MSSV, mã thực tập" />
        <Button type="submit">Tìm kiếm</Button>
      </FilterBar>
    </form>
    {terms.isError && <BlockError message="Không tải được bộ lọc kỳ thực tập." onRetry={() => terms.refetch()} />}
    {coordinator && (companies.isError || lecturers.isError) && <BlockError message="Không tải được bộ lọc doanh nghiệp hoặc giảng viên." onRetry={() => { companies.refetch(); lecturers.refetch() }} />}
    <DataTable caption={coordinator ? 'Danh sách thực tập' : lecturer ? 'Sinh viên hướng dẫn' : 'Sinh viên thực tập tại công ty'} columns={columns}
      rows={query.data?.items} rowKey={(p) => p.id} loading={query.isPending} error={query.isError ? 'Không tải được danh sách thực tập.' : undefined}
      onRetry={() => query.refetch()} filtered={filtered} onClearFilters={reset}
      emptyMessage={coordinator ? 'Chưa có thực tập nào trong danh sách này.' : lecturer ? 'Bạn chưa được phân công hướng dẫn sinh viên nào.' : 'Chưa có sinh viên nào được duyệt thực tập tại công ty.'} />
    {query.data && <Pagination {...query.data} onPage={(p) => change('trang', String(p + 1))} />}
  </div>
}
