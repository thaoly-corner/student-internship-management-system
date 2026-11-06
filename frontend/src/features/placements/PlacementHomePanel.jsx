import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { listPlacements } from '../../api/placements.js'
import { CountGroup } from '../../components/CountGroup.jsx'
import { BlockError, EmptyState, Skeleton } from '../../components/States.jsx'
import { DossierCover } from './DossierCover.jsx'
import styles from './placements.module.css'

export function PlacementHomePanel({ role }) {
  const needed = role === 'COORDINATOR'
  const query = useQuery({ queryKey: ['placements', 'home', role], queryFn: () => listPlacements({ lecturerNeeded: needed, size: role === 'STUDENT' ? 5 : 1 }) })
  if (role !== 'STUDENT') {
    const to = needed ? '/dpv/thuc-tap?nhom=can-phan-cong' : role === 'COMPANY' ? '/dn/sinh-vien' : '/gv/sinh-vien'
    const label = needed ? 'Cần phân công giảng viên' : role === 'COMPANY' ? 'Hồ sơ thực tập tại công ty' : 'Thực tập được phân công'
    return <CountGroup title={needed ? 'Phân công giảng viên' : 'Sinh viên thực tập'} loading={query.isPending}
      error={query.isError ? 'Không tải được số lượng thực tập.' : undefined} onRetry={() => query.refetch()}
      cells={[{ to, label, value: query.data?.total, noun: 'thực tập' }]} />
  }
  return <section className={styles.panel} aria-labelledby="thuc-tap-cua-toi">
    <h2 id="thuc-tap-cua-toi" className={styles.panelTitle}>Thực tập trong kỳ đang mở</h2>
    {query.isPending && <Skeleton width="80%" />}
    {query.isError && <BlockError message="Không tải được thông tin thực tập." onRetry={() => query.refetch()} />}
    {query.data?.items.length === 0 && <EmptyState action={<Link to="/sv/don">Xem đơn ứng tuyển</Link>}>Bạn chưa có thực tập được duyệt trong kỳ đang mở.</EmptyState>}
    {query.data?.items.map((p) => <DossierCover key={p.id} placement={p} />)}
  </section>
}
