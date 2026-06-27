import { HashRouter, Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Today from './pages/Today'
import History from './pages/History'
import Charts from './pages/Charts'
import Detail from './pages/Detail'

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Today />} />
          <Route path="history" element={<History />} />
          <Route path="history/:date" element={<Detail />} />
          <Route path="charts" element={<Charts />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
