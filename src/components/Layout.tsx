import { NavLink, Outlet } from 'react-router-dom'
import './Layout.css'

export default function Layout() {
  return (
    <div className="app">
      <header className="header">
        <h1 className="app-title">🐱 わらびごはんチェッカー</h1>
      </header>
      <nav className="nav">
        <NavLink to="/" end className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
          今日の食事
        </NavLink>
        <NavLink to="/history" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
          履歴
        </NavLink>
        <NavLink to="/charts" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
          グラフ
        </NavLink>
      </nav>
      <main className="main">
        <Outlet />
      </main>
    </div>
  )
}
