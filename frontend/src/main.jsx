import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import './styles/base.css'
import { App, createQueryClient } from './app/App.jsx'
import { routes } from './app/routes.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App router={createBrowserRouter(routes)} queryClient={createQueryClient()} />
  </StrictMode>,
)
