import { useState } from 'react'
import { useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '../../api/http.js'
import { getPlacement } from '../../api/placements.js'
import { addMilestone, listMilestones } from '../../api/milestones.js'
import { Breadcrumb } from '../../components/Breadcrumb.jsx'
import { Button } from '../../components/Button.jsx'
import { Notice } from '../../components/Notice.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { useInDossier } from '../../components/Dossier.jsx'
import { BlockError, ReadOnlyBanner, Skeleton } from '../../components/States.jsx'
import { ErrorPage } from '../errors/ErrorPage.jsx'
import { MilestoneForm, MilestoneList } from './MilestoneList.jsx'
import styles from './milestones.module.css'

/**
 * L-03 Quản lý mốc công việc (FR-37, Should): the assigned Lecturer adds, edits and removes Open milestones of one
 * placement; completed milestones stay read-only with their evidence (PA-29). Another Lecturer gets 404 from the API.
 */
export function LecturerMilestonesPage() {
  const { id } = useParams()
  const client = useQueryClient()
  const placement = useQuery({ queryKey: ['placements', 'detail', id], queryFn: () => getPlacement(id) })
  const milestones = useQuery({ queryKey: ['milestones', Number(id)], queryFn: () => listMilestones(id) })
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useState('')
  const inDossier = useInDossier()

  if (placement.isError && placement.error instanceof ApiError && placement.error.status === 404) return <ErrorPage code="404" />
  if (placement.isPending) return <div aria-busy="true"><Skeleton height={32} width="60%" /></div>
  if (placement.isError) return <BlockError message="Không tải được thực tập." onRetry={() => placement.refetch()} />
  const p = placement.data

  async function changed(message) {
    await client.invalidateQueries({ queryKey: ['milestones', Number(id)] })
    setNotice(message)
  }
  const refresh = () => { setNotice(''); client.invalidateQueries({ queryKey: ['milestones', Number(id)] }) }

  return (
    <div className={styles.page}>
      <Breadcrumb items={[{ to: '/gv/sinh-vien', label: 'Sinh viên hướng dẫn' }]} current="Mốc công việc" />
      <PageHeader title={inDossier ? 'Mốc công việc' : `Mốc công việc · ${p.student.fullName}`}
        subline={inDossier ? undefined : <span><span className="num">{p.student.studentCode ?? '—'} · {p.code}</span> · {p.company.name} · {p.posting.name}</span>}
        actions={milestones.data?.canEdit && !adding
          ? <Button variant="primary" onClick={() => { setNotice(''); setAdding(true) }} aria-expanded={false} aria-controls="moc-moi">Thêm mốc công việc</Button>
          : undefined} />
      {notice && <Notice tone="success">{notice}</Notice>}
      {milestones.data && !milestones.data.canEdit && <ReadOnlyBanner>Thực tập đã hoàn thành hoặc đã hủy · chỉ xem.</ReadOnlyBanner>}
      {adding && (
        <MilestoneForm id="moc-moi" submitLabel="Thêm mốc công việc" onCancel={() => setAdding(false)} onStale={refresh}
          save={(body) => addMilestone(p.id, body)}
          onDone={async () => { setAdding(false); await changed('Đã cập nhật mốc công việc.') }} />
      )}
      <section className={styles.section} aria-labelledby="ds-moc">
        <h2 id="ds-moc" className={styles.sectionTitle}>Danh sách mốc công việc</h2>
        {milestones.isPending && <div aria-busy="true"><Skeleton height={64} /></div>}
        {milestones.isError && <BlockError message="Không tải được mốc công việc." onRetry={() => milestones.refetch()} />}
        {milestones.data && <MilestoneList listing={milestones.data} onChanged={changed} onStale={refresh} />}
      </section>
    </div>
  )
}
