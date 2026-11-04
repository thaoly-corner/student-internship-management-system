import { render } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { App, createQueryClient } from '../app/App.jsx'
import { routes } from '../app/routes.jsx'

/** Renders the real route tree at a given URL, as the browser would. */
export function renderApp(url = '/') {
  const router = createMemoryRouter(routes, { initialEntries: [url] })
  const utils = render(<App router={router} queryClient={createQueryClient()} />)
  return { ...utils, router }
}
