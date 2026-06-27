import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { fetchItems, fetchDaily } from '../lib/sheets'
import type { Item, DailyRecord } from '../lib/sheets'
import './Detail.css'

function calcSectionKcal(
  rows: { itemName: string; amount: string | number }[],
  finished: boolean,
  remaining: string | number,
  items: Item[]
) {
  let totalWeight = 0
  let totalKcal = 0
  for (const row of rows) {
    const item = items.find(i => i.name === row.itemName)
    const amount = Number(row.amount) || 0
    if (item && amount > 0) {
      totalWeight += amount
      totalKcal += amount * item.kcalPerG
    }
  }
  if (finished || totalWeight === 0) return totalKcal
  const rem = Number(remaining) || 0
  return totalKcal - rem * (totalKcal / totalWeight)
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr)
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`
}

type SectionViewProps = {
  label: string
  rows: { itemName: string; amount: string | number }[]
  finished: boolean
  remaining: string | number
  kcal: number
}

function SectionView({ label, rows, finished, remaining, kcal }: SectionViewProps) {
  const activeRows = rows.filter(r => r.itemName)
  if (activeRows.length === 0) return null

  return (
    <div className="detail-section">
      <div className="detail-section-header">
        <span className="detail-label">{label}</span>
        <span className="detail-kcal">{Math.round(kcal)} kcal</span>
      </div>
      {activeRows.map((row, i) => (
        <div key={i} className="detail-row">
          <span className="detail-item-name">{row.itemName}</span>
          <span className="detail-amount">{row.amount} g</span>
        </div>
      ))}
      <div className="detail-remaining">
        {finished
          ? <span className="finished-badge">完食</span>
          : <span>残量: {remaining} g</span>
        }
      </div>
    </div>
  )
}

export default function Detail() {
  const { date } = useParams<{ date: string }>()
  const navigate = useNavigate()
  const [record, setRecord] = useState<DailyRecord | null>(null)
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!date) return
    Promise.all([fetchItems(), fetchDaily(date)])
      .then(([itemData, recordData]) => {
        setItems(itemData)
        setRecord(recordData)
      })
      .catch(() => setError('データの読み込みに失敗しました'))
      .finally(() => setLoading(false))
  }, [date])

  if (loading) return <div className="detail-page"><p className="status-msg">読み込み中...</p></div>
  if (error)   return <div className="detail-page"><p className="status-msg">{error}</p></div>
  if (!record) return <div className="detail-page"><p className="status-msg">データがありません</p></div>

  const morningKcal = calcSectionKcal(record.morning.rows, record.morning.finished, record.morning.remaining, items)
  const snackKcal   = calcSectionKcal(record.snack.rows,   record.snack.finished,   record.snack.remaining,   items)
  const eveningKcal = calcSectionKcal(record.evening.rows, record.evening.finished, record.evening.remaining, items)
  const totalKcal   = morningKcal + snackKcal + eveningKcal

  return (
    <div className="detail-page">
      <button className="back-btn" onClick={() => navigate(-1)}>← 履歴に戻る</button>

      <div className="detail-header">
        <span className="detail-date">{formatDate(date!)}</span>
        <span className="detail-total">合計 {Math.round(totalKcal)} kcal</span>
      </div>

      <SectionView
        label="朝"
        rows={record.morning.rows}
        finished={record.morning.finished}
        remaining={record.morning.remaining}
        kcal={morningKcal}
      />
      <SectionView
        label="おやつ"
        rows={record.snack.rows}
        finished={record.snack.finished}
        remaining={record.snack.remaining}
        kcal={snackKcal}
      />
      <SectionView
        label="夜"
        rows={record.evening.rows}
        finished={record.evening.finished}
        remaining={record.evening.remaining}
        kcal={eveningKcal}
      />

      {record.water && (
        <div className="detail-section">
          <div className="detail-section-header">
            <span className="detail-label">水</span>
          </div>
          <div className="detail-row">
            <span className="detail-item-name">水分量</span>
            <span className="detail-amount">{record.water} ml</span>
          </div>
        </div>
      )}
    </div>
  )
}
