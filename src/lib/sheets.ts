const GAS_URL = import.meta.env.VITE_GAS_URL as string

export type Item = {
  name: string
  kcalPerG: number
  category: string
}

export type HistoryRecord = {
  date: string
  morning: number
  snack: number
  evening: number
  water: number
}

export type MealRow = {
  itemName: string
  amount: string
}

export type MealSection = {
  rows: MealRow[]
  finished: boolean
  remaining: string
  kcal: number
}

export type DailyRecord = {
  date: string
  morning: MealSection
  snack: MealSection
  evening: MealSection
  water: string
}

export async function fetchItems(): Promise<Item[]> {
  const res = await fetch(`${GAS_URL}?action=getItems`)
  return res.json()
}

export async function fetchHistory(): Promise<HistoryRecord[]> {
  const res = await fetch(`${GAS_URL}?action=getHistory`)
  return res.json()
}

export async function fetchDaily(date: string): Promise<DailyRecord | null> {
  const res = await fetch(`${GAS_URL}?action=getDaily&date=${date}`)
  return res.json()
}

export async function saveDaily(data: DailyRecord): Promise<void> {
  await fetch(GAS_URL, {
    method: 'POST',
    body: JSON.stringify({ action: 'saveDaily', ...data }),
  })
}
