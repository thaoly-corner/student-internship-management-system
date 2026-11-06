import { Button } from './Button.jsx'
import styles from './Pagination.module.css'

export function pageFromParams(params) {
  const value = Number(params.get('trang'))
  return Number.isSafeInteger(value) && value > 0 ? Math.min(value - 1, 100000) : 0
}
export function Pagination({ page, size, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / size))
  if (pages === 1 && page === 0) return null
  return <nav className={styles.pagination} aria-label="Phân trang">
    <Button disabled={page === 0} onClick={() => onPage(page - 1)}>Trang trước</Button>
    <span className="num" aria-live="polite">Trang {page + 1} / {pages} · {total} kết quả</span>
    <Button disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}>Trang sau</Button>
  </nav>
}
