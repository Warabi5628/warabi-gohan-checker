import { useState, useEffect } from 'react'
import { fetchItems, fetchDaily, saveDaily, getCachedItems } from '../lib/sheets'
import type { Item, DailyRecord } from '../lib/sheets'
import { errorMessage } from '../lib/useLoad'
import LoadError from '../components/LoadError'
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

function sectionFromRecord(s: DailyRecord['morning']): MealSection {
  return {
    rows: s.rows.map(r => ({ category: '', itemName: r.itemName, amount: String(r.amount || '') })),
    finished: s.finished,
    remaining: String(s.remaining || ''),
  }
}

// 入力済みデータの読み込み状態
type DailyStatus = { state: 'loading' } | { state: 'ready' } | { state: 'error'; message: string }

export default function Today() {
  const today = new Date().toLocaleDateString('sv-SE')
  const [date, setDate] = useState(today)
  // 前回取得した品目があれば、GAS の応答を待たずにプルダウンを出す
  const [items, setItems] = useState<Item[]>(() => getCachedItems() ?? [])
  const [itemsError, setItemsError] = useState('')
  const [itemsTick, setItemsTick] = useState(0)
  const [daily, setDaily] = useState<DailyStatus>({ state: 'loading' })
  const [dailyTick, setDailyTick] = useState(0)
  const [morning, setMorning] = useState<MealSection>(emptySection(3))
  const [snack, setSnack] = useState<MealSection>(emptySection(2))
  const [evening, setEvening] = useState<MealSection>(emptySection(3))
  const [water, setWater] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveMsg, setSaveMsg] = useState('')
  const [saveFailed, setSaveFailed] = useState(false)

  // 品目マスタを最新に更新(失敗しても、キャッシュがあればそのまま使える)
  useEffect(() => {
    let cancelled = false
    fetchItems().then(
      list => {
        if (cancelled) return
        setItems(list)
        setItemsError('')
      },
      e => { if (!cancelled) setItemsError(errorMessage(e)) },
    )
    return () => { cancelled = true }
  }, [itemsTick])

  // 日付が変わったら既存データを読み込む
  useEffect(() => {
    let cancelled = false
    fetchDaily(date).then(
      record => {
        if (cancelled) return
        if (!record) {
          setMorning(emptySection(3))
          setSnack(emptySection(2))
          setEvening(emptySection(3))
          setWater('')
        } else {
          setMorning(sectionFromRecord(record.morning))
          setSnack(sectionFromRecord(record.snack))
          setEvening(sectionFromRecord(record.evening))
          setWater(String(record.water || ''))
        }
        setDaily({ state: 'ready' })
      },
      e => { if (!cancelled) setDaily({ state: 'error', message: errorMessage(e) }) },
    )
    return () => { cancelled = true }
  }, [date, dailyTick])

  function changeDate(value: string) {
    setDate(value)
    setDaily({ state: 'loading' })
    setSaveMsg('')
  }

  function reloadItems() {
    setItemsError('')
    setItemsTick(t => t + 1)
  }

  function reloadDaily() {
    setDaily({ state: 'loading' })
    setDailyTick(t => t + 1)
  }

  // 読み込み前に保存すると、その日の記録が空で上書きされたり、kcal が 0 で保存されたりするため止める
  const canEdit = daily.state === 'ready' && items.length > 0

  const morningKcal = calcSectionKcal(morning, items)
  const snackKcal   = calcSectionKcal(snack, items)
  const eveningKcal = calcSectionKcal(evening, items)
  const totalKcal   = morningKcal + snackKcal + eveningKcal

  async function handleSave() {
    setSaving(true)
    setSaveMsg('')
    setSaveFailed(false)
    try {
      await saveDaily({
        date,
        morning: { ...morning, kcal: morningKcal },
        snack:   { ...snack,   kcal: snackKcal },
        evening: { ...evening, kcal: eveningKcal },
        water,
      })
      setSaveMsg('保存しました！')
    } catch (e) {
      setSaveFailed(true)
      setSaveMsg(`保存に失敗しました：${errorMessage(e)}`)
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
          onChange={e => changeDate(e.target.value)}
        />
        <span className="total-kcal">合計 {Math.round(totalKcal)} kcal</span>
      </div>

      {daily.state === 'error' && (
        <LoadError title="入力済みの記録を読み込めませんでした" message={daily.message} onRetry={reloadDaily} />
      )}
      {itemsError && (
        items.length === 0
          ? <LoadError title="品目を読み込めませんでした" message={itemsError} onRetry={reloadItems} />
          : <LoadError tone="warn" title="最新の品目を取得できませんでした(前回の内容を表示中)" message={itemsError} onRetry={reloadItems} />
      )}
      {daily.state === 'loading' && <p className="loading-note">読み込み中...</p>}

      {/* 読み込みが済むまで入力欄を無効にする(読み込み結果で入力内容が消えるのを防ぐ) */}
      <fieldset className="today-form" disabled={!canEdit}>
        <div className="today-form-inner">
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
        </div>
      </fieldset>

      {saveMsg && <p className={`save-msg${saveFailed ? ' save-msg--error' : ''}`}>{saveMsg}</p>}
      <button className="save-button" onClick={handleSave} disabled={saving || !canEdit}>
        {saving ? '保存中...' : '保存'}
      </button>
    </div>
  )
}
