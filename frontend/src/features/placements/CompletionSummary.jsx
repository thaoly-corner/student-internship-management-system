import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { changePeriodOverride, changePlannedEndDate, getCompletion } from '../../api/placements.js'
import { Button } from '../../components/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { Select } from '../../components/Select.jsx'
import { TextField } from '../../components/TextField.jsx'
import { BlockError, Skeleton } from '../../components/States.jsx'
import styles from './placements.module.css'

export function CompletionSummary({ placement, coordinator = false }) {
  const client = useQueryClient()
  const query = useQuery({ queryKey: ['placements', 'completion', placement.id], queryFn: () => getCompletion(placement.id) })
  const [date, setDate] = useState(placement.plannedEndDate)
  const [override, setOverride] = useState(null)
  const [action, setAction] = useState(null)
  const active = ['APPROVED', 'IN_PROGRESS'].includes(placement.status)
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
    {c && <>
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
        { value: 'NONE', label: 'Theo ngày kết thúc dự kiến' }, { value: 'ENDED', label: 'Đã kết thúc' }, { value: 'NOT_ENDED', label: 'Chưa kết thúc' },
      ]} onChange={(e) => setOverride(e.target.value)} />
      <Button disabled={(override ?? c.periodOverride) === c.periodOverride} onClick={() => setAction('override')}>Cập nhật quyết định thời hạn</Button>
    </div>}
    {coordinator && <ConfirmDialog open={Boolean(action)} title={action === 'date' ? 'Điều chỉnh ngày kết thúc?' : 'Cập nhật quyết định thời hạn?'}
      reasonLabel="Lý do" reasonRequired confirmLabel="Xác nhận" busyLabel="Đang lưu…" onConfirm={confirm} onClose={() => setAction(null)}>
      <p>Thay đổi chỉ áp dụng cho hồ sơ thực tập này. Báo cáo và hai đánh giá vẫn phải được nộp để hoàn tất.</p>
    </ConfirmDialog>}
  </section>
}

export function CompletionFlag({ placement }) {
  const query = useQuery({ queryKey: ['placements', 'completion', placement.id], queryFn: () => getCompletion(placement.id),
    enabled: ['APPROVED', 'IN_PROGRESS'].includes(placement.status) })
  const c = query.data
  if (!c || !c.periodEnded || (c.finalReport && c.companyEvaluation && c.lecturerEvaluation)) return null
  return <span className={styles.completionMissing}>Cần xử lý hoàn tất</span>
}
