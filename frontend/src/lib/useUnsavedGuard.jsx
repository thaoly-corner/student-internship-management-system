import { useBeforeUnload, useBlocker } from 'react-router'
import { ConfirmDialog } from '../components/ConfirmDialog.jsx'

/**
 * Asks before leaving a form with unsaved changes (COMPONENT-INVENTORY §5 FormSection): in-app navigation shows
 * a dialog; closing or reloading the tab gets the browser's own prompt. Returns the dialog to render.
 * @param {boolean} active true while there are unsaved changes and no save is in flight
 * @param {{ title: string, body: string, confirm: string, cancel: string }} copy
 */
export function useUnsavedGuard(active, copy) {
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    active && currentLocation.pathname !== nextLocation.pathname)
  useBeforeUnload((event) => { if (active) event.preventDefault() })

  return (
    <ConfirmDialog open={blocker.state === 'blocked'} title={copy.title} confirmLabel={copy.confirm}
      cancelLabel={copy.cancel} danger onConfirm={async () => blocker.proceed?.()} onClose={() => blocker.reset?.()}>
      {copy.body}
    </ConfirmDialog>
  )
}
