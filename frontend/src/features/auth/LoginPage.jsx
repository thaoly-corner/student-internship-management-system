import { useEffect, useRef, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { useSession } from '../../app/session.jsx'
import { ROLE_HOME, roleForPath } from '../../app/roles.js'
import { BrandMark } from '../../app/BrandMark.jsx'
import { ApiError } from '../../api/http.js'
import { Button } from '../../components/Button.jsx'
import { ErrorSummary } from '../../components/ErrorSummary.jsx'
import { Notice } from '../../components/Notice.jsx'
import { TextField } from '../../components/TextField.jsx'
import { vi } from '../../strings/vi.js'
import styles from './LoginPage.module.css'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const FIELD_IDS = { email: 'dang-nhap-email', password: 'dang-nhap-mat-khau' }

/** Client checks give instant feedback only; the server re-validates and decides (FR-66). */
export function validateLogin({ email, password }) {
  const errors = {}
  const trimmed = email.trim()
  if (!trimmed) errors.email = vi.login.emailRequired
  else if (!EMAIL_PATTERN.test(trimmed)) errors.email = vi.login.emailFormat
  if (!password) errors.password = vi.login.passwordRequired
  return errors
}

/** Only same-app paths inside the user's own section (or shared screens) are followed after login. */
export function safeDestination(next, role) {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/dang-nhap')) return ROLE_HOME[role]
  const owner = roleForPath(next.split('?')[0])
  return owner === null || owner === role ? next : ROLE_HOME[role]
}

/** X-01 Đăng nhập (FR-01). No registration or password reset: accounts come from the seed (BA-02). */
export function LoginPage() {
  const { user, login } = useSession()
  const [params] = useSearchParams()
  const [values, setValues] = useState({ email: '', password: '' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const summaryRef = useRef(null)
  const reason = params.get('ly-do')

  const errorList = [
    ...Object.entries(fieldErrors).map(([field, message]) => ({ fieldId: FIELD_IDS[field], message })),
    ...(formError ? [{ message: formError }] : []),
  ]

  useEffect(() => {
    if (errorList.length > 0) summaryRef.current?.focus()
  }, [fieldErrors, formError]) // eslint-disable-line react-hooks/exhaustive-deps

  // One redirect after login (and for an already signed-in visitor): back to where they were going, if allowed.
  if (user) return <Navigate to={safeDestination(params.get('tiep'), user.role)} replace />

  function update(field) {
    return (event) => setValues((current) => ({ ...current, [field]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    const errors = validateLogin(values)
    setFormError('')
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setBusy(true)
    try {
      await login(values.email.trim(), values.password)
    } catch (error) {
      setBusy(false)
      setValues((current) => ({ ...current, password: '' }))
      if (error instanceof ApiError && error.fieldErrors.length > 0) {
        setFieldErrors(Object.fromEntries(error.fieldErrors.map((item) => [item.field, item.message])))
      } else {
        setFormError(error instanceof ApiError ? error.message : vi.errors.network)
      }
    }
  }

  return (
    <div className={styles.page}>
      <main className={styles.panel} aria-labelledby="dang-nhap-tieu-de">
        <div className={styles.brand}>
          <BrandMark size={32} />
          <div>
            <p className={styles.brandName}>{vi.product.name}</p>
            <p className={styles.brandFull}>{vi.product.fullName}</p>
          </div>
        </div>

        <h1 id="dang-nhap-tieu-de" className={styles.title}>{vi.login.title}</h1>

        {reason === 'dang-xuat' && errorList.length === 0 && <Notice tone="info">{vi.login.loggedOut}</Notice>}
        {reason === 'het-han' && errorList.length === 0 && <Notice tone="warning">{vi.login.expired}</Notice>}
        {errorList.length > 0 && (
          <ErrorSummary
            ref={summaryRef}
            title={formError && Object.keys(fieldErrors).length === 0 ? formError : vi.login.summary(errorList.length)}
            errors={formError && Object.keys(fieldErrors).length === 0 ? [] : errorList}
          />
        )}

        <form className={styles.form} onSubmit={submit} noValidate>
          <TextField
            id={FIELD_IDS.email}
            label={vi.login.email}
            required
            type="email"
            name="email"
            autoComplete="username"
            inputMode="email"
            spellCheck={false}
            value={values.email}
            onChange={update('email')}
            error={fieldErrors.email}
          />
          <TextField
            id={FIELD_IDS.password}
            label={vi.login.password}
            required
            type="password"
            name="password"
            autoComplete="current-password"
            value={values.password}
            onChange={update('password')}
            error={fieldErrors.password}
          />
          <Button type="submit" variant="primary" block busy={busy} busyLabel={vi.login.submitting}>
            {vi.login.submit}
          </Button>
        </form>

        <p className={styles.note}>{vi.login.accountsNote}</p>
      </main>
    </div>
  )
}
