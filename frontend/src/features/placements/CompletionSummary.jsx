import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { changePeriodOverride, changePlannedEndDate, getCompletion } from '../../api/placements.js'
import { Button } from '../../components/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { Select } from '../../components/Select.jsx'
import { FlagChip } from '../../components/StatusPill.jsx'
import { TextField } from '../../components/TextField.jsx'
import { BlockError, Skeleton } from '../../components/States.jsx'
import { formatDate, todayIso } from '../../lib/format.js'
import styles from './placements.module.css'

export function CompletionSummary({ placement, coordinator = false }) {
  const client = useQueryClient()
  const query = useQuery({ queryKey: ['placements', 'completion', placement.id], queryFn: () => getCompletion(placement.id) })
  const [date, setDate] = useState(placement.plannedEndDate)
  const [override, setOverride] = useState(null)
  const [action, setAction] = useState(null)
  const active = ['APPROVED', 'IN_PROGRESS'].includes(placement.status)
  // PA-35: "Đã kết thúc" cannot be chosen before the start date; the server enforces it (409 PERIOD_NOT_STARTED).
  const notStarted = todayIso() < placement.startDate
  const c = query.data
  async function confirm(reason) {
    if (action === 'date') await changePlannedEndDate(placement.id, date, reason, placement.version)
    else await changePeriodOverride(placement.id, override ?? c.periodOverride, reason, placement.version)
    setAction(null)
    await client.invalidateQueries({ queryKey: ['placements'] })
  }
  return <section className={styles.panel} aria-labelledby={`completion-${placement.id}`}>
    <h2 id={`completion-${placement.id}`} className={styles.panelTitle}>Điều kiện hoàn tất thực tập</h2>
    {query.isPending && <Skeleton width="80%" />}
    {query.isError && <BlockError message="Không tải được điều kiện hoàn tất." onRetry={() => query.refetch()} />}
    {c && placement.status === 'CANCELLED' && <p className={styles.meta}>Không áp dụng: thực tập đã bị hủy.</p>}
    {c && placement.status !== 'CANCELLED' && <>
      <ul className={styles.completionList}>
        {[
          [c.periodEnded, 'Thời gian thực tập đã kết thúc', 'Thời gian thực tập chưa kết thúc'],
          [c.finalReport, 'Đã có báo cáo cuối kỳ', 'Sinh viên chưa nộp báo cáo cuối kỳ'],
          [c.companyEvaluation, 'Doanh nghiệp đã nộp đánh giá', 'Doanh nghiệp chưa nộp đánh giá'],
          [c.lecturerEvaluation, 'Giảng viên đã nộp đánh giá', 'Giảng viên chưa nộp đánh giá'],
        ].map(([done, yes, no]) => <li key={yes}><span className={done ? styles.completionDone : styles.completionMissing} aria-hidden="true">{done ? '✓' : '○'}</span> {done ? yes : no}</li>)}
      </ul>
      {coordinator && c.periodOverride !== 'NONE' && <p className={styles.meta}>Quyết định thời hạn: {c.periodOverride === 'ENDED' ? 'Đã kết thúc' : 'Chưa kết thúc'}</p>}
    </>}
    {coordinator && active && c && <div className={styles.rail}>
      <TextField label="Ngày kết thúc dự kiến" type="date" value={date} min={placement.startDate} onChange={(e) => setDate(e.target.value)} />
      <Button disabled={!date || date <= placement.startDate || date === placement.plannedEndDate} onClick={() => setAction('date')}>Điều chỉnh ngày kết thúc</Button>
      <Select label="Quyết định thời hạn" value={override ?? c.periodOverride} options={[
        { value: 'NONE', label: 'Theo ngày kết thúc dự kiến' }, { value: 'ENDED', label: 'Đã kết thúc', disabled: notStarted }, { value: 'NOT_ENDED', label: 'Chưa kết thúc' },
      ]} help={notStarted ? `Chỉ chọn được "Đã kết thúc" từ ngày bắt đầu thực tập (${formatDate(placement.startDate)}).` : undefined}
      onChange={(e) => setOverride(e.target.value)} />
      <Button disabled={(override ?? c.periodOverride) === c.periodOverride} onClick={() => setAction('override')}>Cập nhật quyết định thời hạn</Button>
    </div>}
    {coordinator && <ConfirmDialog open={Boolean(action)} title={action === 'date' ? 'Điều chỉnh ngày kết thúc?' : 'Cập nhật quyết định thời hạn?'}
      reasonLabel="Lý do" reasonRequired confirmLabel="Xác nhận" busyLabel="Đang lưu…" onConfirm={confirm} onClose={() => setAction(null)}>
      <p>Thay đổi chỉ áp dụng cho hồ sơ thực tập này. Báo cáo và hai đánh giá vẫn phải được nộp để hoàn tất.</p>
    </ConfirmDialog>}
  </section>
}

const CONDITIONS = [
  ['periodEnded', 'Thời gian thực tập kết thúc', 'chưa hết đợt'],
  ['finalReport', 'Báo cáo cuối kỳ', 'báo cáo cuối kỳ'],
  ['companyEvaluation', 'Đánh giá của doanh nghiệp', 'đánh giá doanh nghiệp'],
  ['lecturerEvaluation', 'Đánh giá của giảng viên', 'đánh giá giảng viên'],
]

/**
 * CompletionMini (COMPONENT-INVENTORY; K-05, L-02, C-04): four squares plus a visible text with the missing conditions
 * (FR-62), read from the list row itself, so a page of rows needs no extra request per row.
 */
export function CompletionMini({ placement }) {
  const c = placement.completion
  if (!c || placement.status === 'CANCELLED') return <span className={styles.meta}>Không áp dụng</span>
  const met = CONDITIONS.filter(([key]) => c[key]).length
  const missing = CONDITIONS.filter(([key]) => !c[key]).map(([, , short]) => short)
  return <span className={styles.mini}>
    <span className={styles.miniSquares} aria-hidden="true" title={CONDITIONS.map(([key, label]) => `${label}: ${c[key] ? 'đạt' : 'chưa đạt'}`).join(' · ')}>
      {CONDITIONS.map(([key]) => <span key={key} className={c[key] ? styles.miniDone : styles.miniMissing} />)}
    </span>
    <span className={styles.titleCell}>
      <span className="num">{met}/4 điều kiện</span>
      {missing.length > 0 && <span className={styles.sub}>Thiếu: {missing.join(', ')}</span>}
    </span>
  </span>
}

/** "Đã hết đợt" (FR-58) for a placement that is still open: the period has ended but it is not Completed yet. */
export function PeriodEndedFlag({ placement }) {
  if (!placement.completion?.periodEnded || !['APPROVED', 'IN_PROGRESS'].includes(placement.status)) return null
  return <FlagChip tone="ended">Đã hết đợt</FlagChip>
}
