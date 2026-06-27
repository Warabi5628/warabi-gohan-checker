import { useState, useEffect } from 'react'
import {
  LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer
} from 'recharts'
import { fetchHistory } from '../lib/sheets'
import './Charts.css'

type ChartData = {
  date: string
  朝: number
  おやつ: number
  夜: number
  合計: number
  水: number
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr)
  return `${d.getMonth() + 1}/${d.getDate()}`
}

type ChartType = 'line' | 'bar'

export default function Charts() {
  const [chartType, setChartType] = useState<ChartType>('line')
  const [data, setData] = useState<ChartData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchHistory()
      .then(records => {
        setData(records.map(r => ({
          date: formatDate(r.date),
          朝: Math.round(r.morning),
          おやつ: Math.round(r.snack),
          夜: Math.round(r.evening),
          合計: Math.round(r.morning + r.snack + r.evening),
          水: r.water,
        })))
      })
      .catch(() => setError('データの読み込みに失敗しました'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <p className="status-msg">読み込み中...</p>
  if (error)   return <p className="status-msg">{error}</p>
  if (data.length === 0) return <p className="status-msg">データがありません</p>

  return (
    <div className="charts-page">
      <div className="chart-toggle">
        <button
          className={`toggle-btn ${chartType === 'line' ? 'active' : ''}`}
          onClick={() => setChartType('line')}
        >
          折れ線
        </button>
        <button
          className={`toggle-btn ${chartType === 'bar' ? 'active' : ''}`}
          onClick={() => setChartType('bar')}
        >
          積み上げ棒
        </button>
      </div>

      {chartType === 'line' ? (
        <div className="chart-wrap">
          <p className="chart-title">カロリー・水分量（直近30日）</p>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} interval={4} />
              <YAxis yAxisId="kcal" orientation="left" width={28} tick={{ fontSize: 10 }} domain={[0, 300]} />
              <YAxis yAxisId="water" orientation="right" width={28} tick={{ fontSize: 10 }} domain={[0, 200]} />
              <Tooltip
                formatter={(value, name) =>
                  name === '水' ? [`${value}ml`, name] : [`${value}kcal`, name]
                }
              />
              <Line yAxisId="kcal" type="linear" dataKey="合計" stroke="#f97316" strokeWidth={2} dot={false} />
              <Line yAxisId="water" type="linear" dataKey="水" stroke="#7dd3fc" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
          <div className="axis-note">
            <span style={{ color: '#f97316' }}>━ 合計kcal（左軸）</span>
            <span style={{ color: '#7dd3fc' }}>━ 水ml（右軸）</span>
          </div>
        </div>
      ) : (
        <div className="chart-wrap">
          <p className="chart-title">時間帯別カロリー（直近30日）</p>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} interval={4} />
              <YAxis width={28} tick={{ fontSize: 10 }} />
              <Tooltip formatter={(value, name) => [`${value}kcal`, name]} />
              <Legend wrapperStyle={{ fontSize: 14 }} />
              <Bar dataKey="朝" stackId="a" fill="#fb923c" />
              <Bar dataKey="おやつ" stackId="a" fill="#fcd34d" />
              <Bar dataKey="夜" stackId="a" fill="#c2410c" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}
