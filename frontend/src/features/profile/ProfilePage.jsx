import { useEffect, useRef, useState } from 'react'
import { useBeforeUnload, useBlocker } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchMyProfile, saveMyProfile } from '../../api/studentProfile.js'
import { ApiError } from '../../api/http.js'
import { SESSION_KEY } from '../../app/session.jsx'
import { Button } from '../../components/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { ErrorSummary } from '../../components/ErrorSummary.jsx'
import { Notice } from '../../components/Notice.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { BlockError, Skeleton } from '../../components/States.jsx'
import { TextArea } from '../../components/TextArea.jsx'
import { TextField } from '../../components/TextField.jsx'
import { vi } from '../../strings/vi.js'
import { emailChanged, isDirty, toBody, toValues, validate } from './profileForm.js'
import styles from './ProfilePage.module.css'

const PROFILE_KEY = ['me', 'student-profile']
const fieldId = (field) => `ho-so-${field}`
const T = vi.profile

/**
 * S-02 Hồ sơ của tôi (FR-05, FR-06, FR-07). T4 form: one section in a 720px column, rules on the right.
 * The server owns validation, uniqueness and persistence; this page mirrors the checks for instant feedback.
 */
export function ProfilePage() {
  const query = useQuery({ queryKey: PROFILE_KEY, queryFn: fetchMyProfile })
  // The form keeps its own state after a save; it is rebuilt only when the user asks to reload the profile.
  const [formKey, setFormKey] = useState(0)
  async function reload() {
    await query.refetch()
    setFormKey((key) => key + 1)
  }

  return (
    <div className={styles.page}>
      <PageHeader title={T.title} subline={T.subline} />
      {query.isPending && <ProfileSkeleton />}
      {query.isError && <BlockError message={T.loadFailed} onRetry={() => query.refetch()} />}
      {query.isSuccess && <ProfileForm key={formKey} profile={query.data} onReload={reload} />}
    </div>
  )
}

function ProfileForm({ profile, onReload }) {
  const queryClient = useQueryClient()
  const initial = toValues(profile)
  const [values, setValues] = useState(initial)
  const [baseline, setBaseline] = useState(initial)
  const [version, setVersion] = useState(profile.version)
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [stale, setStale] = useState(false)
  const [saved, setSaved] = useState(false)
  const [confirmEmail, setConfirmEmail] = useState(false)
  const [busy, setBusy] = useState(false)
  const summaryRef = useRef(null)

  const dirty = isDirty(values, baseline)
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    dirty && !busy && currentLocation.pathname !== nextLocation.pathname)
  useBeforeUnload((event) => { if (dirty) event.preventDefault() })

  const errorList = [
    ...Object.entries(fieldErrors).map(([field, message]) => ({ fieldId: fieldId(field), message })),
    ...(formError ? [{ message: formError }] : []),
  ]
  useEffect(() => {
    if (errorList.length > 0) summaryRef.current?.focus()
  }, [fieldErrors, formError]) // eslint-disable-line react-hooks/exhaustive-deps

  function update(field) {
    return (event) => {
      const next = event.target.value
      setValues((current) => ({ ...current, [field]: next }))
      setSaved(false)
      if (fieldErrors[field]) setFieldErrors(({ [field]: _removed, ...rest }) => rest)
    }
  }

  async function persist() {
    setBusy(true)
    setFormError('')
    setStale(false)
    try {
      const updated = await saveMyProfile(toBody(values, version))
      const next = toValues(updated)
      queryClient.setQueryData(PROFILE_KEY, updated)
      queryClient.invalidateQueries({ queryKey: SESSION_KEY }) // the shell shows the saved name
      setValues(next)
      setBaseline(next)
      setVersion(updated.version)
      setFieldErrors({})
      setSaved(true)
    } catch (error) {
      if (error instanceof ApiError && error.fieldErrors.length > 0) {
        setFieldErrors(Object.fromEntries(error.fieldErrors.map((item) => [item.field, item.message])))
      } else if (error instanceof ApiError && error.code === 'STALE_STATE') {
        setStale(true)
        setFormError(error.message)
      } else {
        setFormError(error instanceof ApiError ? error.message : vi.errors.network)
      }
    } finally {
      setBusy(false)
      setConfirmEmail(false)
    }
  }

  function submit(event) {
    event.preventDefault()
    setSaved(false)
    setFormError('')
    const errors = validate(values)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return
    if (emailChanged(values, baseline)) {
      setConfirmEmail(true)
      return
    }
    persist()
  }

  const onlyFormError = formError && Object.keys(fieldErrors).length === 0

  return (
    <div className={styles.layout}>
      <form className={styles.form} onSubmit={submit} noValidate aria-labelledby="ho-so-muc">
        {saved && <Notice tone="success">{T.saved}</Notice>}
        {errorList.length > 0 && (
          <ErrorSummary ref={summaryRef} title={onlyFormError ? formError : T.summary(errorList.length)}
            errors={onlyFormError ? [] : errorList} />
        )}
        {stale && (
          <div>
            <Button variant="secondary" onClick={onReload}>
              {T.reload}
            </Button>
          </div>
        )}

        <section className={styles.section}>
          <h2 id="ho-so-muc" className={styles.sectionTitle}>{T.section}</h2>
          <div className={styles.grid}>
            <TextField id={fieldId('studentCode')} label={T.labels.studentCode} required value={values.studentCode}
              onChange={update('studentCode')} error={fieldErrors.studentCode} autoComplete="off" spellCheck={false}
              className="num" maxLength={40} />
            <TextField id={fieldId('fullName')} label={T.labels.fullName} required value={values.fullName}
              onChange={update('fullName')} error={fieldErrors.fullName} autoComplete="name" />
            <div className={styles.wide}>
              <TextField id={fieldId('email')} label={T.labels.email} required type="email" value={values.email}
                onChange={update('email')} error={fieldErrors.email} help={T.help.email} autoComplete="email"
                spellCheck={false} inputMode="email" />
            </div>
            <TextField id={fieldId('className')} label={T.labels.className} required value={values.className}
              onChange={update('className')} error={fieldErrors.className} />
            <TextField id={fieldId('major')} label={T.labels.major} required value={values.major}
              onChange={update('major')} error={fieldErrors.major} />
            <TextField id={fieldId('phone')} label={T.labels.phone} type="tel" value={values.phone}
              onChange={update('phone')} error={fieldErrors.phone} autoComplete="tel" inputMode="tel" className="num" />
            <div className={styles.wide}>
              <TextArea id={fieldId('skills')} label={T.labels.skills} value={values.skills} help={T.help.skills}
                onChange={update('skills')} error={fieldErrors.skills} />
            </div>
          </div>
          <div className={styles.actions}>
            {dirty && (
              <Button variant="tertiary" onClick={() => { setValues(baseline); setFieldErrors({}); setFormError('') }}>
                {T.discard}
              </Button>
            )}
            <Button type="submit" variant="primary" busy={busy} busyLabel={T.saving} disabled={!dirty} reasonId={!dirty && !saved ? 'ho-so-khong-doi' : undefined}>
              {T.save}
            </Button>
          </div>
          {!dirty && !saved && <p id="ho-so-khong-doi" className={styles.reason}>{T.noChanges}</p>}
        </section>
      </form>

      <aside className={styles.rules} aria-labelledby="ho-so-luu-y">
        <h2 id="ho-so-luu-y" className={styles.rulesTitle}>{T.rulesTitle}</h2>
        <ul className={styles.ruleList}>
          {T.rules.map((rule) => <li key={rule}>{rule}</li>)}
        </ul>
      </aside>

      <ConfirmDialog open={confirmEmail} title={T.emailDialog.title} confirmLabel={T.emailDialog.confirm}
        busyLabel={T.saving} onConfirm={persist} onClose={() => setConfirmEmail(false)}>
        {T.emailDialog.body(values.email.trim())}
      </ConfirmDialog>

      <ConfirmDialog open={blocker.state === 'blocked'} title={T.leaveDialog.title} confirmLabel={T.leaveDialog.confirm}
        cancelLabel={T.leaveDialog.cancel} danger onConfirm={async () => blocker.proceed?.()} onClose={() => blocker.reset?.()}>
        {T.leaveDialog.body}
      </ConfirmDialog>
    </div>
  )
}

function ProfileSkeleton() {
  return (
    <div className={styles.layout} aria-busy="true">
      <div className={styles.form}>
        <section className={styles.section}>
          <Skeleton width={180} height={20} />
          <div className={styles.grid}>
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className={styles.skeletonField}><Skeleton width={110} /><Skeleton height={40} /></div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
