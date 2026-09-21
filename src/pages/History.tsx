import { useNavigate } from 'react-router-dom'
import { fetchHistory } from '../lib/sheets'
import { useLoad } from '../lib/useLoad'
import LoadError from '../components/LoadError'
import './History.css'

function formatDate(dateStr: string) {
  const d = new Date(dateStr)
  return `${d.getMonth() + 1}/${d.getDate()}`
}

export default function History() {
  const navigate = useNavigate()
  const { data, loading, error, reload } = useLoad(fetchHistory)

  if (loading) return <p className="status-msg">読み込み中...</p>
  if (error)   return <LoadError title="履歴を読み込めませんでした" message={error} onRetry={reload} />
  if (!data || data.length === 0) return <p className="status-msg">データがありません</p>

  const records = [...data].reverse()

  return (
    <div className="history-page">
      <p className="table-note">朝・おやつ・夜・合計: kcal ／ 水: ml</p>
      <table className="history-table">
        <thead>
          <tr>
            <th>日付</th>
            <th>朝</th>
            <th>おやつ</th>
            <th>夜</th>
            <th>合計</th>
            <th>水</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {records.map(rec => {
            const total = rec.morning + rec.snack + rec.evening
            return (
              <tr key={rec.date}>
                <td>{formatDate(rec.date)}</td>
                <td>{Math.round(rec.morning)}</td>
                <td>{rec.snack ? Math.round(rec.snack) : '—'}</td>
                <td>{Math.round(rec.evening)}</td>
                <td className="total-cell">{Math.round(total)}</td>
                <td>{rec.water}</td>
                <td>
                  <button
                    className="detail-btn"
                    onClick={() => navigate(`/history/${rec.date}`)}
                  >
                    詳細
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
