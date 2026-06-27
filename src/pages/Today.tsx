import { useState, useEffect } from 'react'
import { fetchItems, fetchDaily, saveDaily } from '../lib/sheets'
import type { Item } from '../lib/sheets'
import './Today.css'

type MealRow = {
  category: string
  itemName: string
  amount: string
}

type MealSection = {
  rows: MealRow[]
  finished: boolean
  remaining: string
}

const emptyRow = (): MealRow => ({ category: '', itemName: '', amount: '' })

const emptySection = (rowCount: number): MealSection => ({
  rows: Array.from({ length: rowCount }, emptyRow),
  finished: false,
  remaining: '',
})

function calcSectionKcal(section: MealSection, items: Item[]) {
  let totalWeight = 0
  let totalKcal = 0

  for (const row of section.rows) {
    const item = items.find(i => i.name === row.itemName)
    const amount = parseFloat(row.amount) || 0
    if (item && amount > 0) {
      totalWeight += amount
      totalKcal += amount * item.kcalPerG
    }
  }

  if (section.finished || totalWeight === 0) return totalKcal

  const remaining = parseFloat(section.remaining) || 0
  const avgDensity = totalKcal / totalWeight
  return totalKcal - remaining * avgDensity
}

type SectionProps = {
  label: string
  section: MealSection
  setSection: (s: MealSection) => void
  kcal: number
  items: Item[]
}

function MealSectionBlock({ label, section, setSection, kcal, items }: SectionProps) {
  function updateRow(index: number, field: keyof MealRow, value: string) {
    const newRows = section.rows.map((row, i) =>
      i === index ? { ...row, [field]: value } : row
    )
    setSection({ ...section, rows: newRows })
  }

  return (
    <div className="meal-section">
      <div className="section-header">
        <span className="section-label">{label}</span>
        <span className="section-kcal">{Math.round(kcal)} kcal</span>
      </div>
      {section.rows.map((row, i) => {
        const categories = [...new Set(items.map(it => it.category))].filter(Boolean)
        const filteredItems = row.category
          ? items.filter(it => it.category === row.category)
          : items
        return (
          <div key={i} className="meal-row">
            <select
              className="category-select"
              value={row.category}
              onChange={e => {
                const newRows = section.rows.map((r, idx) =>
                  idx === i ? { ...r, category: e.target.value, itemName: '' } : r
                )
                setSection({ ...section, rows: newRows })
              }}
            >
              <option value="">分類</option>
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
            <select
              className="item-select"
              value={row.itemName}
              onChange={e => updateRow(i, 'itemName', e.target.value)}
            >
              <option value="">-- 品目 --</option>
              {filteredItems.map(item => (
                <option key={item.name} value={item.name}>{item.name}</option>
              ))}
            </select>
            <input
              type="number"
              inputMode="decimal"
              className="amount-input"
              placeholder="g"
              value={row.amount}
              onChange={e => updateRow(i, 'amount', e.target.value)}
            />
          </div>
        )
      })}
      <div className="remaining-row">
        <label className="finished-check">
          <input
            type="checkbox"
            checked={section.finished}
            onChange={e => setSection({ ...section, finished: e.target.checked })}
          />
          完食
        </label>
        {!section.finished && (
          <div className="remaining-input-wrap">
            <span>残量</span>
            <input
              type="number"
              inputMode="decimal"
              className="amount-input"
              placeholder="g"
              value={section.remaining}
              onChange={e => setSection({ ...section, remaining: e.target.value })}
            />
          </div>
        )}
      </div>
    </div>
  )
}

export default function Today() {
  const today = new Date().toLocaleDateString('sv-SE')
  const [date, setDate] = useState(today)
  const [items, setItems] = useState<Item[]>([])
  const [morning, setMorning] = useState<MealSection>(emptySection(3))
  const [snack, setSnack] = useState<MealSection>(emptySection(2))
  const [evening, setEvening] = useState<MealSection>(emptySection(3))
  const [water, setWater] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveMsg, setSaveMsg] = useState('')

  // 品目マスタを取得
  useEffect(() => {
    fetchItems().then(setItems).catch(() => setSaveMsg('品目の読み込みに失敗しました'))
  }, [])

  // 日付が変わったら既存データを読み込む
  useEffect(() => {
    fetchDaily(date).then(record => {
      if (!record) {
        setMorning(emptySection(3))
        setSnack(emptySection(2))
        setEvening(emptySection(3))
        setWater('')
        return
      }
      setMorning({
        rows: record.morning.rows.map(r => ({ category: '', itemName: r.itemName, amount: String(r.amount || '') })),
        finished: record.morning.finished,
        remaining: String(record.morning.remaining || ''),
      })
      setSnack({
        rows: record.snack.rows.map(r => ({ category: '', itemName: r.itemName, amount: String(r.amount || '') })),
        finished: record.snack.finished,
        remaining: String(record.snack.remaining || ''),
      })
      setEvening({
        rows: record.evening.rows.map(r => ({ category: '', itemName: r.itemName, amount: String(r.amount || '') })),
        finished: record.evening.finished,
        remaining: String(record.evening.remaining || ''),
      })
      setWater(String(record.water || ''))
    }).catch(() => {})
  }, [date])

  const morningKcal = calcSectionKcal(morning, items)
  const snackKcal   = calcSectionKcal(snack, items)
  const eveningKcal = calcSectionKcal(evening, items)
  const totalKcal   = morningKcal + snackKcal + eveningKcal

  async function handleSave() {
    setSaving(true)
    setSaveMsg('')
    try {
      await saveDaily({
        date,
        morning: { ...morning, kcal: morningKcal },
        snack:   { ...snack,   kcal: snackKcal },
        evening: { ...evening, kcal: eveningKcal },
        water,
      })
      setSaveMsg('保存しました！')
    } catch {
      setSaveMsg('保存に失敗しました')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="today-page">
      <div className="date-row">
        <input
          type="date"
          className="date-input"
          value={date}
          onChange={e => setDate(e.target.value)}
        />
        <span className="total-kcal">合計 {Math.round(totalKcal)} kcal</span>
      </div>

      <MealSectionBlock label="朝" section={morning} setSection={setMorning} kcal={morningKcal} items={items} />
      <MealSectionBlock label="おやつ" section={snack} setSection={setSnack} kcal={snackKcal} items={items} />
      <MealSectionBlock label="夜" section={evening} setSection={setEvening} kcal={eveningKcal} items={items} />

      <div className="meal-section">
        <div className="section-header">
          <span className="section-label">水</span>
        </div>
        <div className="meal-row">
          <span className="water-label">水分量</span>
          <input
            type="number"
            inputMode="decimal"
            className="amount-input"
            placeholder="ml"
            value={water}
            onChange={e => setWater(e.target.value)}
          />
        </div>
      </div>

      {saveMsg && <p className="save-msg">{saveMsg}</p>}
      <button className="save-button" onClick={handleSave} disabled={saving}>
        {saving ? '保存中...' : '保存'}
      </button>
    </div>
  )
}
