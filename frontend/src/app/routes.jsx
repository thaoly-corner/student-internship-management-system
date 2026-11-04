import { RequireRole, RequireSession, RootRedirect, SharedShell } from './guards.jsx'
import { LoginPage } from '../features/auth/LoginPage.jsx'
import { ErrorPage } from '../features/errors/ErrorPage.jsx'
import { RoleHome } from '../features/home/RoleHome.jsx'

/** Route map (ARCHITECTURE.md 7.2). Later modules add their screens under each role section. */
export const routes = [
  { path: '/', element: <RootRedirect /> },
  { path: '/dang-nhap', element: <LoginPage /> },
  {
    element: <SharedShell />,
    children: [{ path: '/loi/:code', element: <ErrorPage /> }],
  },
  {
    element: <RequireSession />,
    children: [
      { path: '/sv', element: <RequireRole role="STUDENT" />, children: [{ index: true, element: <RoleHome /> }] },
      { path: '/dn', element: <RequireRole role="COMPANY" />, children: [{ index: true, element: <RoleHome /> }] },
      { path: '/gv', element: <RequireRole role="LECTURER" />, children: [{ index: true, element: <RoleHome /> }] },
      { path: '/dpv', element: <RequireRole role="COORDINATOR" />, children: [{ index: true, element: <RoleHome /> }] },
    ],
  },
  {
    element: <SharedShell />,
    children: [{ path: '*', element: <ErrorPage code="404" /> }],
  },
]
