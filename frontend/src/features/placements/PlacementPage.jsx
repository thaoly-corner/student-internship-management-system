import { ResultSummary } from './LifecyclePage.jsx'
import { CompletionSummary } from './CompletionSummary.jsx'
import { CoordinatorEvaluations } from '../evaluations/EvaluationPage.jsx'
import { CoordinatorRequests } from './CancellationRequests.jsx'
import { Navigate, useSearchParams } from 'react-router'
import { DocumentsTab, MilestonesTab, ProgressTab } from './DossierTabs.jsx'
import { useState } from 'react'
import { useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '../../api/http.js'
import { getPlacement, placementHistory, assignLecturer, cancelPlacement, changeLecturer } from '../../api/placements.js'
import { listLecturers } from '../../api/people.js'
import { Breadcrumb } from '../../components/Breadcrumb.jsx'
import { Button } from '../../components/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { Notice } from '../../components/Notice.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { Select } from '../../components/Select.jsx'
import { BlockError, ReadOnlyBanner, Skeleton } from '../../components/States.jsx'
import { Tabs } from '../../components/Tabs.jsx'
import { LogDisclosure } from '../../components/LogDisclosure.jsx'
import { ErrorPage } from '../errors/ErrorPage.jsx'
import { formatDateTime } from '../../lib/format.js'
import { DossierCover } from './DossierCover.jsx'
import { AuditList } from './AuditList.jsx'
import styles from './placements.module.css'

/**
 * K-06: the Coordinator's placement dossier. Above the tabs: the cover, the "Tiến trình thực tập" panel (X-03 with the
 * four conditions and the period controls, DEC-17), the result once Completed (FR-63) and the audited "Lịch sử thao tác"
 * folded. Tabs: progress (default), milestones, documents and coordinator actions.
 */
export function PlacementPage() {
  const { id } = useParams()
  return <Placement key={id} id={id} />
}
function Placement({ id }) {
  const client = useQueryClient()
  const [params] = useSearchParams()
  const tab = params.get('muc')
  const query = useQuery({ queryKey: ['placements', 'detail', id], queryFn: () => getPlacement(id) })
  const history = useQuery({ queryKey: ['placements', 'history', id], queryFn: () => placementHistory(id) })
  const lecturers = useQuery({ queryKey: ['lecturers'], queryFn: listLecturers })
  const [assigning, setAssigning] = useState(false)
  const [lecturerId, setLecturerId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const p = query.data
  const mutable = p && ['APPROVED', 'IN_PROGRESS'].includes(p.status)
  if (tab === 'danh-gia') return <Navigate to={`/dpv/thuc-tap/${id}?muc=thao-tac`} replace />
  // No tab, or the former Truy vết tab (DEC-16): open Tiến độ; the trace is above the tabs now (DEC-17).
  if (!tab || tab === 'truy-vet' || tab === 'moc') return <Navigate to={`/dpv/thuc-tap/${id}?muc=tien-do`} replace />
  if (query.isError && query.error instanceof ApiError && query.error.status === 404) return <ErrorPage code="404" />
  async function refresh() {
    await Promise.all(['placements', 'applications'].map((key) => client.invalidateQueries({ queryKey: [key] })))
  }
  async function assign(event) {
    event.preventDefault(); setError('')
    if (!lecturerId) { setError('Vui lòng chọn giảng viên hướng dẫn.'); return }
    setBusy(true)
    try {
      if (p.lecturer) await changeLecturer(id, lecturerId, p.version)
      else await assignLecturer(id, lecturerId, p.version)
      setAssigning(false); setNotice(p.lecturer ? 'Đã đổi giảng viên hướng dẫn. Giảng viên trước không còn truy cập thực tập này.' : 'Đã phân công giảng viên hướng dẫn.'); setLecturerId(''); await refresh()
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'Không kết nối được máy chủ. Vui lòng thử lại.')
      await query.refetch()
    } finally { setBusy(false) }
  }
  async function cancel(reason) {
    try {
      await cancelPlacement(id, reason, p.version)
      setCancelling(false); setNotice('Đã hủy thực tập và giải phóng chỗ của tin.'); await refresh()
    } catch (failure) { await query.refetch(); throw failure }
  }
  return <div className={styles.page}>
    <Breadcrumb items={[{ to: '/dpv/thuc-tap', label: 'Danh sách thực tập' }]} current={p?.code ?? 'Quản lý thực tập'} />
    {query.isPending && <div aria-busy="true"><Skeleton height={32} width="50%" /></div>}
    {query.isError && <BlockError message="Không tải được hồ sơ thực tập." onRetry={() => query.refetch()} />}
    {p && <>
      <PageHeader title="Quản lý thực tập" subline={p.code} />
      {notice && <Notice tone="success">{notice}</Notice>}
      {p.cancellation && <Notice tone="info"><p>Thực tập đã hủy · {p.cancellation.by} · {formatDateTime(p.cancellation.at)}.</p><p className={styles.reason}>Lý do: {p.cancellation.reason}</p></Notice>}
      <div className={styles.main}>
          <DossierCover placement={p} />
          <CompletionSummary placement={p} coordinator />
          {p.status === 'COMPLETED' && <ResultSummary placementId={p.id} status={p.status} />}
          <LogDisclosure title="Lịch sử thao tác" count={history.data?.length} unit="thao tác">
            {history.isPending && <Skeleton width="80%" />}
            {history.isError && <BlockError message="Không tải được lịch sử thao tác." onRetry={() => history.refetch()} />}
            {history.data && <AuditList items={history.data} />}
          </LogDisclosure>
          <Tabs label="Nội dung hồ sơ" items={[
            { to: `/dpv/thuc-tap/${id}?muc=tien-do`, label: 'Tiến độ' },
            { to: `/dpv/thuc-tap/${id}?muc=tai-lieu`, label: 'Tài liệu và báo cáo' },
            { to: `/dpv/thuc-tap/${id}?muc=thao-tac`, label: 'Thao tác điều phối' }]} />
          {/* DEC-18: milestones (the plan) above the weekly reports (the journal), both read-only for the Coordinator. */}
          {tab === 'tien-do' && <>
            <section aria-labelledby="k06-moc"><h2 id="k06-moc" className={styles.panelTitle}>Mốc công việc</h2><MilestonesTab placementId={id} /></section>
            <section aria-labelledby="k06-bao-cao"><h2 id="k06-bao-cao" className={styles.panelTitle}>Báo cáo tiến độ</h2><ProgressTab placementId={id} /></section>
          </>}
          {tab === 'tai-lieu' && <DocumentsTab placementId={id} />}
          {tab === 'thao-tac' && <div className={styles.coordinatorActions}>
          <section className={styles.panel} aria-labelledby="thao-tac-dpv">
            <h2 id="thao-tac-dpv" className={styles.panelTitle}>Giảng viên hướng dẫn</h2>
            {!mutable ? <ReadOnlyBanner>Thực tập đã hoàn thành hoặc đã hủy · chỉ xem.</ReadOnlyBanner> : <>
              <p>{p.lecturer?.name ?? 'Chưa phân công'}</p>
              {<>
                {p.lecturerNeeded && <p className={styles.meta}>Sinh viên chưa thể gửi báo cáo tiến độ hoặc hoàn thành mốc công việc khi chưa có giảng viên.</p>}
                <Button aria-expanded={assigning} aria-controls="phan-cong-form" onClick={() => { setAssigning(!assigning); setError('') }}>{p.lecturer ? 'Đổi' : 'Phân công'}</Button>
                {assigning && <form id="phan-cong-form" onSubmit={assign} className={styles.rail}>
                  {p.lecturer && <p className={styles.meta}>Giảng viên trước sẽ không còn truy cập thực tập này; nhận xét đã viết vẫn giữ tên người viết.</p>}
                  <Select label={p.lecturer ? 'Giảng viên mới' : 'Giảng viên hướng dẫn'} value={lecturerId} required placeholder="Chọn giảng viên"
                    options={(lecturers.data ?? []).filter((l) => l.id !== p.lecturer?.id).map((l) => ({ value: String(l.id), label: l.fullName }))}
                    onChange={(e) => { setLecturerId(e.target.value); setError('') }} disabled={lecturers.isPending || lecturers.isError || busy} />
                  {lecturers.isError && <BlockError message="Không tải được danh sách giảng viên." onRetry={() => lecturers.refetch()} />}
                  {error && <p role="alert">{error}</p>}
                  <div className={styles.inlineActions}>
                    <Button type="submit" variant="primary" busy={busy} busyLabel="Đang lưu…" disabled={lecturers.isPending || lecturers.isError}>{p.lecturer ? 'Lưu thay đổi' : 'Lưu phân công'}</Button>
                    <Button disabled={busy} onClick={() => setAssigning(false)}>Hủy bỏ</Button>
                  </div>
                </form>}
              </>}
              <Button variant="danger" onClick={() => setCancelling(true)}>Hủy thực tập…</Button>
            </>}
          </section>
          <CoordinatorRequests key={p.version} placement={p} onDecided={async (message) => { setNotice(message); await refresh(); await history.refetch() }} />
          <CoordinatorEvaluations placementId={id} />
          </div>}

      </div>
      <ConfirmDialog open={cancelling} title={`Hủy thực tập của ${p.student.fullName}?`} danger reasonLabel="Lý do hủy" reasonRequired
        confirmLabel="Hủy thực tập" busyLabel="Đang hủy…" onConfirm={cancel} onClose={() => setCancelling(false)}>
        <p>Thực tập sẽ chuyển sang Đã hủy và không tính vào giới hạn một thực tập mỗi kỳ hay số chỗ của tin.</p>
      </ConfirmDialog>
    </>}
  </div>
}
