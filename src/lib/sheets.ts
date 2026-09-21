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

// 通信失敗の理由を画面にそのまま出せる日本語メッセージで持つ
export class ApiError extends Error {}

const GET_TIMEOUT_MS = 15000
const POST_TIMEOUT_MS = 20000
// 読み込み(GET)の再試行までの待ち時間。1回目失敗→1秒後→2秒後で最大3回試す
const RETRY_DELAYS_MS = [1000, 2000]

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

const badResponse = () => new ApiError('サーバーから想定外の応答がありました')

// 1回分の通信。時間切れ・HTTPエラー・通信断をApiErrorに揃える
async function request(url: string, init: RequestInit | undefined, timeoutMs: number): Promise<string> {
  if (!GAS_URL) throw new ApiError('接続先(GAS)のURLが設定されていません')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, { ...init, signal: controller.signal })
    if (!res.ok) throw new ApiError(`サーバーがエラーを返しました(${res.status})`)
    return await res.text()
  } catch (e) {
    if (e instanceof ApiError) throw e
    if (e instanceof DOMException && e.name === 'AbortError') {
      throw new ApiError('応答がありませんでした(時間切れ)')
    }
    throw new ApiError('通信できませんでした(ネットワークを確認してください)')
  } finally {
    clearTimeout(timer)
  }
}

// GASはエラーでもHTTP 200で {"error": "..."} を返すため、中身を見て判定する
function parseJson(text: string): unknown {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw badResponse()
  }
  if (data !== null && typeof data === 'object' && 'error' in data) {
    throw new ApiError(`サーバーエラー: ${String((data as { error: unknown }).error)}`)
  }
  return data
}

async function getJson(query: string): Promise<unknown> {
  let lastError: unknown
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    if (attempt > 0) await sleep(RETRY_DELAYS_MS[attempt - 1])
    try {
      return parseJson(await request(`${GAS_URL}?${query}`, undefined, GET_TIMEOUT_MS))
    } catch (e) {
      lastError = e
      // URL未設定は待っても直らないので再試行しない
      if (!GAS_URL) break
    }
  }
  throw lastError
}

// ---- 品目マスタのキャッシュ ----
// 品目はほとんど変わらないので端末に保存しておき、GASが不調でもプルダウンを出せるようにする
const ITEMS_CACHE_KEY = 'warabi:items:v1'

export function getCachedItems(): Item[] | null {
  try {
    const raw = localStorage.getItem(ITEMS_CACHE_KEY)
    if (!raw) return null
    const data: unknown = JSON.parse(raw)
    return Array.isArray(data) && data.length > 0 ? (data as Item[]) : null
  } catch {
    return null
  }
}

function saveCachedItems(items: Item[]) {
  try {
    localStorage.setItem(ITEMS_CACHE_KEY, JSON.stringify(items))
  } catch {
    // 保存できなくてもアプリの動作には影響しない
  }
}

// ---- 読み込み ----

export async function fetchItems(): Promise<Item[]> {
  const data = await getJson('action=getItems')
  if (!Array.isArray(data)) throw badResponse()
  const items = data as Item[]
  saveCachedItems(items)
  return items
}

// 取得に失敗したら前回のキャッシュで代用する(キャッシュもなければエラー)
export async function fetchItemsOrCached(): Promise<Item[]> {
  try {
    return await fetchItems()
  } catch (e) {
    const cached = getCachedItems()
    if (cached) return cached
    throw e
  }
}

export async function fetchHistory(): Promise<HistoryRecord[]> {
  const data = await getJson('action=getHistory')
  if (!Array.isArray(data)) throw badResponse()
  return data as HistoryRecord[]
}

// 記録のない日は null
export async function fetchDaily(date: string): Promise<DailyRecord | null> {
  const data = await getJson(`action=getDaily&date=${encodeURIComponent(date)}`)
  if (data === null) return null
  const rec = data as Partial<DailyRecord>
  if (typeof data !== 'object' || !rec.morning || !rec.snack || !rec.evening) throw badResponse()
  return data as DailyRecord
}

// 二重登録を避けるため、保存(POST)は自動で再試行しない
export async function saveDaily(data: DailyRecord): Promise<void> {
  let text: string
  try {
    text = await request(GAS_URL, {
      method: 'POST',
      body: JSON.stringify({ action: 'saveDaily', ...data }),
    }, POST_TIMEOUT_MS)
  } catch (e) {
    if (e instanceof ApiError && e.message.startsWith('応答がありませんでした')) {
      throw new ApiError('保存の応答がありませんでした。履歴で保存されたか確認してから、必要なら再度保存してください')
    }
    throw e
  }
  // エラー応答(HTMLのエラーページや {"error": ...})を「保存しました」と誤表示しない
  if (text.trimStart().startsWith('<')) throw badResponse()
  try {
    parseJson(text)
  } catch (e) {
    // JSONでない応答は判定できないので成功扱い。{"error": ...} だけ失敗にする
    if (e instanceof ApiError && e.message.startsWith('サーバーエラー')) throw e
  }
}
