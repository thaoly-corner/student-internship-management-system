import { useState } from 'react'
import { Link } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { listPlacements } from '../../api/placements.js'
import { listMilestones } from '../../api/milestones.js'
import { reportingWeeks } from '../../api/progress.js'
import { Notice } from '../../components/Notice.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { BlockError, EmptyState, ReadOnlyBanner, Skeleton } from '../../components/States.jsx'
import { Tabs } from '../../components/Tabs.jsx'
import { FlagChip } from '../../components/StatusPill.jsx'
import { formatDate, formatDateTime, weekLabel } from '../../lib/format.js'
import { LifecycleLink, ResultSummary } from '../placements/LifecyclePage.jsx'
import { CompletionSummary } from '../placements/CompletionSummary.jsx'
import { DossierCover } from '../placements/DossierCover.jsx'
import { pickOwnPlacement } from '../documents/DocumentsPage.jsx'
import { MilestoneList } from './MilestoneList.jsx'
import { StudentRequest } from '../placements/CancellationRequests.jsx'
import { nextMilestone } from './milestoneRules.js'
import styles from './milestones.module.css'

const NO_LECTURER = 'Chưa có giảng viên hướng dẫn. Bạn chưa thể đánh dấu hoàn thành mốc công việc hoặc gửi báo cáo tiến độ.'

/**
 * S-06 Kỳ thực tập của tôi (FR-38, FR-39 S, FR-76). Cover, then the milestones; the rail lists what is next.
 * The progress-report tab joins with M13, the cancellation request with M14 and the trace link with I4 (DEC-06).
 */
export function MyInternshipPage() {
  const placements = useQuery({ queryKey: ['placements', 'own'], queryFn: () => listPlacements({ size: 20 }) })
  const placement = pickOwnPlacement(placements.data?.items)
  return (
    <div className={styles.page}>
      <PageHeader title="Kỳ thực tập của tôi" />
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
  const client = useQueryClient()
  const key = ['milestones', p.id]
  const milestones = useQuery({ queryKey: key, queryFn: () => listMilestones(p.id) })
  const [notice, setNotice] = useState('')
  const active = p.status === 'APPROVED' || p.status === 'IN_PROGRESS'
  const next = nextMilestone(milestones.data?.items)

  async function changed(message) {
    await client.invalidateQueries({ queryKey: key })
    await client.invalidateQueries({ queryKey: ['milestones', 'home'] })
    setNotice(message)
  }

  return (
    <div className={styles.split}>
      <div className={styles.main}>
        {active && p.lecturerNeeded && <Notice tone="warning">{NO_LECTURER}</Notice>}
        {notice && <Notice tone="success">{notice}</Notice>}
        <DossierCover placement={p} />
        <CompletionSummary placement={p} />
        <LifecycleLink id={p.id} />
        <ResultSummary placementId={p.id} status={p.status} />
        {p.cancellation && (
          <ReadOnlyBanner>
            Đã hủy ngày {formatDateTime(p.cancellation.at)} · chỉ xem. <span className={styles.cancelNote}>Lý do: {p.cancellation.reason}</span>
          </ReadOnlyBanner>
        )}
        <Tabs label="Nội dung thực tập" items={[{ to: '/sv/thuc-tap', label: 'Mốc công việc' }, { to: '/sv/bao-cao', label: 'Báo cáo tiến độ' }, { to: '/sv/tai-lieu', label: 'Tài liệu' }]} />
        <section className={styles.section} aria-labelledby="moc-cong-viec">
          <h2 id="moc-cong-viec" className={styles.sectionTitle}>Mốc công việc</h2>
          {milestones.isPending && <div aria-busy="true"><Skeleton height={64} /></div>}
          {milestones.isError && <BlockError message="Không tải được mốc công việc." onRetry={() => milestones.refetch()} />}
          {milestones.data && (
            <MilestoneList listing={milestones.data} onChanged={changed}
              onStale={() => { setNotice(''); client.invalidateQueries({ queryKey: key }) }} />
          )}
        </section>
      </div>
      <aside className={styles.rail} aria-label="Việc cần làm">
        <section className={styles.panel} aria-labelledby="viec-can-lam">
          <h2 id="viec-can-lam" className={styles.panelTitle}>Việc cần làm</h2>
          <ul className={styles.todo}>
            <li>
              <span className={styles.meta}>Mốc công việc tiếp theo</span>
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
