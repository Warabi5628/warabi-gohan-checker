import { useParams, useNavigate } from 'react-router-dom'

export default function Detail() {
  const { date } = useParams()
  const navigate = useNavigate()

  return (
    <div>
      <button onClick={() => navigate(-1)} style={{ marginBottom: 16 }}>← 履歴に戻る</button>
      <p>{date} の詳細（後で実装）</p>
    </div>
  )
}
