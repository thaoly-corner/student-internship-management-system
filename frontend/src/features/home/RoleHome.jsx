import { useSession } from '../../app/session.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { vi } from '../../strings/vi.js'

/**
 * The landing page each role reaches after login (FR-01). M02 delivers only the header; the role's
 * summary panels and shortcuts are M06 (DEC-07), so nothing here pretends to be a feature yet.
 */
export function RoleHome() {
  const { user } = useSession()
  const title = user.role === 'COORDINATOR' ? vi.nav.overview : vi.nav.home
  return <PageHeader title={title} subline={`${user.fullName} · ${vi.roles[user.role]}`} />
}
