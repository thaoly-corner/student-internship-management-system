import { Navigate, Outlet, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { ApiError } from '../../api/http.js'
import { getStudentProfile } from '../../api/people.js'
import { getPlacement } from '../../api/placements.js'
import { DossierShell } from '../../components/Dossier.jsx'
import { BlockError, Skeleton } from '../../components/States.jsx'
import { ErrorPage } from '../errors/ErrorPage.jsx'
import { StudentFacts } from '../students/StudentFacts.jsx'
import { CompletionSummary } from './CompletionSummary.jsx'
import { DossierCover } from './DossierCover.jsx'
import { ResultSummary, TraceLog } from './LifecyclePage.jsx'
import { StudentMilestonesSection } from '../milestones/MyInternshipPage.jsx'
import { LecturerMilestonesPage } from '../milestones/LecturerMilestonesPage.jsx'
import { LecturerProgressPage, ProgressListPage } from '../progress/ProgressPages.jsx'
import { useSession } from '../../app/session.jsx'
import styles from './placements.module.css'

/*
 * DEC-16: one page per placement for each role, with the inventory screens as its tabs. No business rule changes:
 * every tab calls the same API as the screen it replaces, and the server still decides the scope.
 */

/**
 * Student: S-06 (Tổng quan, which also carries X-03 as its "Tiến trình thực tập" panel and log, DEC-17), S-07, S-08
 * and S-09 under "Kỳ thực tập của tôi".
 */
export function StudentDossierLayout() {
  return <DossierShell title="Kỳ thực tập của tôi" tabsLabel="Nội dung thực tập" tabs={[
    { to: '/sv/thuc-tap', label: 'Tổng quan' },
    { to: '/sv/bao-cao', label: 'Tiến độ', prefix: true },
    { to: '/sv/tai-lieu', label: 'Tài liệu và báo cáo cuối kỳ' },
    { to: '/sv/ket-qua', label: 'Kết quả' },
  ]}><Outlet /></DossierShell>
}

function usePlacement() {
  const { id } = useParams()
  return { id, query: useQuery({ queryKey: ['placements', 'detail', id], queryFn: () => getPlacement(id), retry: false }) }
}

/** The shared frame of the Lecturer and Company dossiers: X-02 when out of scope (FR-04), then the shell. */
function PlacementDossier({ base, back, tabs }) {
  const { id, query } = usePlacement()
  const error = query.error
  if (error instanceof ApiError && (error.status === 403 || error.status === 404)) return <ErrorPage code={String(error.status)} />
  if (query.isPending) return <div aria-busy="true"><Skeleton height={32} width="50%" /></div>
  if (query.isError) return <BlockError message="Không tải được hồ sơ thực tập." onRetry={() => query.refetch()} />
  const p = query.data
  return <DossierShell title={p.student.fullName} breadcrumb={{ items: [back] }} tabsLabel="Nội dung hồ sơ thực tập"
    subline={<span><span className="num">{p.student.studentCode ?? '—'} · {p.code}</span> · {p.company.name} · {p.posting.name}</span>}
    tabs={tabs.map((tab) => ({ ...tab, to: `${base}/thuc-tap/${id}${tab.to}` }))}>
    <Outlet />
  </DossierShell>
}

/** Lecturer: Tổng quan (X-03 progress panel and log, X-04), Tiến độ (L-03 + weekly reports) and L-04 for one assigned placement. */
export function LecturerDossierLayout() {
  return <PlacementDossier base="/gv" back={{ to: '/gv/sinh-vien', label: 'Sinh viên hướng dẫn' }} tabs={[
    { to: '', label: 'Tổng quan' }, { to: '/bao-cao', label: 'Tiến độ' }, { to: '/danh-gia', label: 'Đánh giá' }]} />
}

/** Company: Tổng quan (the limited X-03, FR-64) and C-05 for one placement of the own company. */
export function CompanyDossierLayout() {
  return <PlacementDossier base="/dn" back={{ to: '/dn/sinh-vien', label: 'Sinh viên thực tập' }} tabs={[
    { to: '', label: 'Tổng quan' }, { to: '/danh-gia', label: 'Đánh giá' }]} />
}

/**
 * Tổng quan tab: the cover, the "Tiến trình thực tập" panel (X-03 + the four conditions, DEC-17), the result once
 * Completed for the Lecturer (FR-63; never for Company), X-04 for the Lecturer (FR-08), and the folded log.
 */
export function PlacementOverview({ withProfile = false }) {
  const { query } = usePlacement()
  const { user } = useSession()
  const p = query.data
  const profile = useQuery({ queryKey: ['students', 'profile', String(p?.student.id)], queryFn: () => getStudentProfile(p.student.id),
    enabled: Boolean(withProfile && p), retry: false })
  if (!p) return null
  return <>
    <DossierCover placement={p} />
    <CompletionSummary placement={p} />
    {p.status === 'COMPLETED' && user.role !== 'COMPANY' && <ResultSummary placementId={p.id} status={p.status} />}
    {withProfile && <section className={styles.panel} aria-labelledby="ho-so-sinh-vien">
      <h2 id="ho-so-sinh-vien" className={styles.panelTitle}>Hồ sơ sinh viên</h2>
      {profile.isPending && <div aria-busy="true"><Skeleton width="60%" /></div>}
      {profile.isError && <BlockError message="Không tải được hồ sơ sinh viên." onRetry={() => profile.refetch()} />}
      {profile.data && <StudentFacts student={profile.data} />}
    </section>}
    <TraceLog placementId={p.id} />
  </>
}

/**
 * "Tiến độ" (DEC-18): the milestones (the plan, with due dates) above the weekly progress reports (the journal, with the
 * Lecturer's comments). Two separate features, one place: both are the Progress step of the trace (FR-64).
 */
export function StudentProgressTab() {
  return <><StudentMilestonesSection /><ProgressListPage /></>
}

/** The Lecturer's "Tiến độ": L-03 (add, edit, remove Open milestones, FR-37) above the weekly reports and comments (FR-43). */
export function LecturerProgressTab() {
  return <><LecturerMilestonesPage /><LecturerProgressPage /></>
}

/** The former "Mốc công việc" tab address leads to "Tiến độ", which now holds the milestones (DEC-18). */
export function MilestoneTabRedirect() {
  const { id } = useParams()
  return <Navigate to={`/gv/thuc-tap/${id}/bao-cao`} replace />
}

/** The former Truy vết tab address (DEC-16) leads to Tổng quan, where the trace now lives (DEC-17). */
export function TraceTabRedirect() {
  const { id } = useParams()
  const { user } = useSession()
  const home = user.role === 'STUDENT' ? '/sv/thuc-tap' : `${user.role === 'COMPANY' ? '/dn' : '/gv'}/thuc-tap/${id}`
  return <Navigate to={home} replace />
}
