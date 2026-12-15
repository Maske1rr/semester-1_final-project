// Черновик формы в localStorage. R4.
import { isObject } from '../domain/validation.ts'

export type Draft = {
  itemId: string
  name: string
  email: string
  quantity: string
  comment: string
}

export type DraftResult = {
  draft: Draft | null
  error: string
}

const DRAFT_KEY = 'booking-draft:defense'

function isDraft(value: unknown): value is Draft {
  return (
    isObject(value) &&
    typeof value.itemId === 'string' &&
    typeof value.name === 'string' &&
    typeof value.email === 'string' &&
    typeof value.quantity === 'string' &&
    typeof value.comment === 'string'
  )
}

export function saveDraft(draft: Draft): string {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    return ''
  } catch {
    return 'Не удалось сохранить черновик: хранилище недоступно'
  }
}

export function loadDraft(): DraftResult {
  let text: string | null
  try {
    text = localStorage.getItem(DRAFT_KEY)
  } catch {
    return { draft: null, error: 'Хранилище недоступно, черновик не загружен' }
  }
  if (text === null) {
    return { draft: null, error: '' }
  }

  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    data = null
  }
  if (!isDraft(data)) {
    return { draft: null, error: 'Черновик поврежден и не восстановлен' }
  }
  return { draft: data, error: '' }
}

export function removeDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY)
  } catch {
    return
  }
}
