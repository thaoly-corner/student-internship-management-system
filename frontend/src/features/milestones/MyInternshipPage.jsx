import { useState } from 'react'
import { Link } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { listPlacements } from '../../api/placements.js'
import { listMilestones } from '../../api/milestones.js'
import { reportingWeeks } from '../../api/progress.js'
import { Notice } from '../../components/Notice.jsx'
import { BlockError, EmptyState, ReadOnlyBanner, Skeleton } from '../../components/States.jsx'
import { FlagChip } from '../../components/StatusPill.jsx'
import { formatDate, formatDateTime, weekLabel } from '../../lib/format.js'
import { CompletionSummary } from '../placements/CompletionSummary.jsx'
import { TraceLog } from '../placements/LifecyclePage.jsx'
import { DossierCover } from '../placements/DossierCover.jsx'
import { pickOwnPlacement } from '../documents/DocumentsPage.jsx'
import { MilestoneList } from './MilestoneList.jsx'
import { StudentRequest } from '../placements/CancellationRequests.jsx'
import { nextMilestone } from './milestoneRules.js'
import styles from './milestones.module.css'

const NO_LECTURER = 'Chưa có giảng viên hướng dẫn. Bạn chưa thể đánh dấu hoàn thành mốc công việc hoặc gửi báo cáo tiến độ.'

/**
 * S-06 Kỳ thực tập của tôi (FR-39 S, FR-76): the Tổng quan tab of the Student dossier (DEC-16). Cover, the
 * "Tiến trình thực tập" panel (X-03 with the four completion conditions, DEC-17) and the folded log; the rail lists
 * what is next. The milestones and the weekly reports are the "Tiến độ" tab (DEC-18); documents and the result are
 * the dossier's other tabs.
 */
export function MyInternshipPage() {
  const placements = useQuery({ queryKey: ['placements', 'own'], queryFn: () => listPlacements({ size: 20 }) })
  const placement = pickOwnPlacement(placements.data?.items)
  return (
    <div className={styles.page}>
      {placements.isPending && <div aria-busy="true"><Skeleton height={120} /></div>}
      {placements.isError && <BlockError message="Không tải được thông tin thực tập." onRetry={() => placements.refetch()} />}
      {placements.isSuccess && !placement && (
        <EmptyState action={<Link to="/sv/don">Xem đơn ứng tuyển của tôi</Link>}>Bạn chưa có thực tập được duyệt trong kỳ đang mở.</EmptyState>
      )}
      {placement && <Dossier placement={placement} />}
    </div>
  )
}

function Dossier({ placement: p }) {
  const milestones = useQuery({ queryKey: ['milestones', p.id], queryFn: () => listMilestones(p.id) })
  const active = p.status === 'APPROVED' || p.status === 'IN_PROGRESS'
  const next = nextMilestone(milestones.data?.items)

  return (
    <div className={styles.split}>
      <div className={styles.main}>
        {active && p.lecturerNeeded && <Notice tone="warning">{NO_LECTURER}</Notice>}
        <DossierCover placement={p} />
        <CompletionSummary placement={p} />
        {p.status === 'COMPLETED' && <p>Thực tập đã hoàn thành. <Link to="/sv/ket-qua">Xem kết quả thực tập</Link></p>}
        {p.cancellation && (
          <ReadOnlyBanner>
            Đã hủy ngày {formatDateTime(p.cancellation.at)} · chỉ xem. <span className={styles.cancelNote}>Lý do: {p.cancellation.reason}</span>
          </ReadOnlyBanner>
        )}
        <TraceLog placementId={p.id} />
      </div>
      <aside className={styles.rail} aria-label="Việc cần làm">
        <section className={styles.panel} aria-labelledby="viec-can-lam">
          <h2 id="viec-can-lam" className={styles.panelTitle}>Việc cần làm</h2>
          <ul className={styles.todo}>
            <li>
              <span className={styles.meta}>Mốc công việc tiếp theo · <Link to="/sv/bao-cao">Xem tiến độ</Link></span>
              {milestones.isPending ? <Skeleton width="70%" />
                : next ? <span>{next.title} · hạn <span className="num">{formatDate(next.dueDate)}</span> {next.overdue && <FlagChip tone="negative">Quá hạn</FlagChip>}</span>
                  : <span>{milestones.data?.items.length ? 'Đã hoàn thành tất cả mốc công việc.' : 'Chưa có mốc công việc.'}</span>}
            </li>
            {active && <ThisWeekReport placementId={p.id} />}
            <li>
              <span className={styles.meta}>Tài liệu liên quan</span>
              <Link to="/sv/tai-lieu">Xem và tải lên tài liệu</Link>
            </li>
          </ul>
        </section>
        {(active || p.status === 'CANCELLED') && <StudentRequest placementId={p.id} />}
      </aside>
    </div>
  )
}

/**
 * The Student's milestones (FR-38, FR-39; S-06 content), the first part of the dossier's "Tiến độ" tab (DEC-18): the plan
 * with its due dates; marking one done needs evidence and an assigned Lecturer (FR-76).
 */
export function StudentMilestonesSection() {
  const client = useQueryClient()
  const placements = useQuery({ queryKey: ['placements', 'own'], queryFn: () => listPlacements({ size: 20 }) })
  const p = pickOwnPlacement(placements.data?.items)
  const key = ['milestones', p?.id]
  const milestones = useQuery({ queryKey: key, queryFn: () => listMilestones(p.id), enabled: Boolean(p) })
  const [notice, setNotice] = useState('')
  if (!p) return null
  async function changed(message) {
    await client.invalidateQueries({ queryKey: key })
    await client.invalidateQueries({ queryKey: ['milestones', 'home'] })
    setNotice(message)
  }
  return (
    <section className={styles.section} aria-labelledby="moc-cong-viec">
      <h2 id="moc-cong-viec" className={styles.sectionTitle}>Mốc công việc</h2>
      {notice && <Notice tone="success">{notice}</Notice>}
      {milestones.isPending && <div aria-busy="true"><Skeleton height={64} /></div>}
      {milestones.isError && <BlockError message="Không tải được mốc công việc." onRetry={() => milestones.refetch()} />}
      {milestones.data && (
        <MilestoneList listing={milestones.data} onChanged={changed}
          onStale={() => { setNotice(''); client.invalidateQueries({ queryKey: key }) }} />
      )}
    </section>
  )
}

/** S-01 panel "Mốc công việc tiếp theo" (DECISION_LOG S-01, FR-39): the earliest Open milestone, flagged if overdue. */
export function NextMilestonePanel() {
  const placements = useQuery({ queryKey: ['placements', 'own'], queryFn: () => listPlacements({ size: 20 }) })
  const placement = pickOwnPlacement(placements.data?.items)
  const active = placement && (placement.status === 'APPROVED' || placement.status === 'IN_PROGRESS')
  const milestones = useQuery({ queryKey: ['milestones', 'home', placement?.id], queryFn: () => listMilestones(placement.id), enabled: Boolean(active) })
  if (!active) return null
  const next = nextMilestone(milestones.data?.items)
  return (
    <section className={styles.panel} aria-labelledby="moc-tiep-theo">
      <h2 id="moc-tiep-theo" className={styles.panelTitle}>Mốc công việc tiếp theo</h2>
      {milestones.isPending && <Skeleton width="70%" />}
      {milestones.isError && <BlockError message="Không tải được mốc công việc." onRetry={() => milestones.refetch()} />}
      {milestones.data && (next
        ? <p>{next.title} · hạn <span className="num">{formatDate(next.dueDate)}</span> {next.overdue && <FlagChip tone="negative">Quá hạn</FlagChip>}</p>
        : <p className={styles.meta}>{milestones.data.items.length ? 'Đã hoàn thành tất cả mốc công việc.' : 'Chưa có mốc công việc.'}</p>)}
      <Link to="/sv/thuc-tap">Xem kỳ thực tập của tôi</Link>
    </section>
  )
}

/** S-06 rail "Việc cần làm": this week's progress report status (PA-17), from the server's reporting weeks. */
function ThisWeekReport({ placementId }) {
  const weeks = useQuery({ queryKey: ['progress', 'weeks', placementId], queryFn: () => reportingWeeks(placementId) })
  const current = weeks.data?.[0]
  return (
    <li>
      <span className={styles.meta}>Báo cáo tuần này</span>
      {weeks.isPending ? <Skeleton width="60%" />
        : weeks.isError ? <span>Không tải được.</span>
          : !current ? <span>Chưa đến tuần báo cáo đầu tiên.</span>
            : current.updateId
              ? <span>{weekLabel(current.weekNumber, current.weekStart)} · đã nộp</span>
              : <span>{weekLabel(current.weekNumber, current.weekStart)} · chưa nộp · <Link to="/sv/bao-cao/moi">Viết báo cáo</Link></span>}
    </li>
  )
}
