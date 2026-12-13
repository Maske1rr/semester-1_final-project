// Фильтры в sessionStorage. R3, R4.
import { isCategory, isObject } from '../domain/validation.ts'

export type Filters = {
  search: string
  category: string
}

export type FiltersResult = {
  filters: Filters | null
  error: string
}

const FILTERS_KEY = 'obektiv-filters'

function isFilters(value: unknown): value is Filters {
  return (
    isObject(value) &&
    typeof value.search === 'string' &&
    (value.category === '' || isCategory(value.category))
  )
}

export function saveFilters(filters: Filters): string {
  try {
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify(filters))
    return ''
  } catch {
    return 'Не удалось сохранить фильтры: хранилище недоступно'
  }
}

export function loadFilters(): FiltersResult {
  let text: string | null
  try {
    text = sessionStorage.getItem(FILTERS_KEY)
  } catch {
    return { filters: null, error: 'Хранилище недоступно, фильтры не восстановлены' }
  }
  if (text === null) {
    return { filters: null, error: '' }
  }

  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    data = null
  }
  if (!isFilters(data)) {
    return { filters: null, error: 'Сохраненные фильтры повреждены и сброшены' }
  }
  return { filters: data, error: '' }
}
