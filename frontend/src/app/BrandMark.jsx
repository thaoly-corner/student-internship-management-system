import styles from './BrandMark.module.css'

/** The SIMS mark: a dossier folder with its tab, in dossier blue (DESIGN.md Shapes). */
export function BrandMark({ size = 28 }) {
  return (
    <svg className={styles.mark} width={size} height={size * 0.86} viewBox="0 0 28 24" aria-hidden="true" focusable="false">
      <path d="M2 4a2 2 0 0 1 2-2h7l2.5 3H24a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4z" fill="currentColor" />
      <path d="M8 11h12M8 15h8" stroke="#FFFFFF" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  )
}
