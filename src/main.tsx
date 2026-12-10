import React from 'react'
import ReactDOM from 'react-dom/client'
import { useEffect, useState } from 'react'
import App from './App'
import ServiceApp from './services/ServiceApp'
import { CatCompanion } from './components/CatCompanion'
import './styles/tokens.css'
import './styles/global.css'
import './styles/service.css'
import './styles/pet.css'
import './styles/walk.css'
import './styles/exercise.css'

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '')
const getRoutePath = (pathname: string) => {
  if (!basePath) return pathname
  if (pathname === basePath) return '/'
  return pathname.startsWith(`${basePath}/`) ? pathname.slice(basePath.length) || '/' : pathname
}
const getBrowserPath = (routePath: string) => {
  const route = routePath.startsWith('/') ? routePath : `/${routePath}`
  return basePath ? `${basePath}${route === '/' ? '/' : route}` : route
}

function Root() {
  const [path, setPath] = useState(() => getRoutePath(window.location.pathname))

  useEffect(() => {
    const syncPath = () => setPath(getRoutePath(window.location.pathname))
    window.addEventListener('popstate', syncPath)
    return () => window.removeEventListener('popstate', syncPath)
  }, [])

  const navigate = (nextPath: string) => {
    if (getRoutePath(window.location.pathname) === nextPath) return
    window.history.pushState({}, '', getBrowserPath(nextPath))
    setPath(nextPath)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return <>
    {path === '/app' || path.startsWith('/app/')
      ? <ServiceApp path={path.startsWith('/app/') ? path : '/app'} navigate={navigate} />
      : <App onStart={() => navigate('/app')} />}
    <CatCompanion />
  </>
}

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><Root /></React.StrictMode>)
