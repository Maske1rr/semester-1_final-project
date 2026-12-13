// Состояние интерфейса и обработка действий. R2–R6.
import { getItems } from '../api/client.ts'
import { ItemCard } from '../components/item-card.ts'
import { CATEGORY_LABELS, FEATURE_LABEL } from '../domain/rules.ts'
import type { CatalogItem } from '../models/types.ts'

function getElement<T extends HTMLElement>(id: string, type: { new (): T }): T {
  const element = document.getElementById(id)
  if (!(element instanceof type)) {
    throw new Error(`На странице нет элемента #${id}`)
  }
  return element
}

const searchInput = getElement('search', HTMLInputElement)
const categorySelect = getElement('category', HTMLSelectElement)
const filtersReset = getElement('filters-reset', HTMLButtonElement)
const catalogCount = getElement('catalog-count', HTMLElement)
const catalogStatus = getElement('catalog-status', HTMLElement)
const catalogRetry = getElement('catalog-retry', HTMLButtonElement)
const catalogEmpty = getElement('catalog-empty', HTMLElement)
const emptyReset = getElement('empty-reset', HTMLButtonElement)
const catalogList = getElement('catalog-list', HTMLUListElement)
const detailsBody = getElement('details-body', HTMLElement)
const formItem = getElement('form-item', HTMLElement)

let items: CatalogItem[] = []
let selectedId = ''

function getSelectedItem(): CatalogItem | undefined {
  return items.find((item) => item.id === selectedId)
}

function getFilteredItems(): CatalogItem[] {
  const search = searchInput.value.trim().toLowerCase()
  const category = categorySelect.value
  return items.filter((item) => {
    const matchesSearch = item.title.toLowerCase().includes(search)
    const matchesCategory = category === '' || item.category === category
    return matchesSearch && matchesCategory
  })
}

function renderCatalog(): void {
  const filtered = getFilteredItems()
  catalogCount.textContent = `Найдено: ${filtered.length}`
  catalogEmpty.hidden = items.length === 0 || filtered.length > 0

  catalogList.replaceChildren()
  for (const item of filtered) {
    const card = new ItemCard()
    card.item = item
    card.selected = item.id === selectedId
    const listItem = document.createElement('li')
    listItem.append(card)
    catalogList.append(listItem)
  }
}

function updateSelection(): void {
  for (const card of catalogList.querySelectorAll('item-card')) {
    if (card instanceof ItemCard && card.item !== null) {
      card.selected = card.item.id === selectedId
    }
  }
}

function addText(tag: string, className: string, text: string): void {
  const element = document.createElement(tag)
  element.className = className
  element.textContent = text
  detailsBody.append(element)
}

function renderDetails(): void {
  detailsBody.replaceChildren()
  const item = getSelectedItem()
  if (item === undefined) {
    addText('p', 'status', 'Выберите комплект в каталоге.')
    formItem.textContent = 'Комплект не выбран'
    return
  }
  addText('h3', 'details__title', item.title)
  addText('p', 'details__text', CATEGORY_LABELS[item.category])
  addText('p', 'details__text', item.description)
  addText('p', 'details__text', `${FEATURE_LABEL}: ${item.feature}`)
  addText('p', 'details__text', `Свободно: ${item.remaining} из ${item.capacity}`)
  formItem.textContent = `Выбран: ${item.title}`
}

async function loadCatalog(): Promise<void> {
  catalogStatus.textContent = 'Загрузка каталога...'
  catalogRetry.hidden = true
  try {
    items = await getItems()
    catalogStatus.textContent = items.length === 0 ? 'Каталог пуст.' : ''
  } catch (error) {
    const message = error instanceof Error ? error.message : 'неизвестная ошибка'
    if (items.length > 0) {
      catalogStatus.textContent = `Не удалось обновить каталог: ${message}. Показаны старые данные.`
    } else {
      catalogStatus.textContent = `Не удалось загрузить каталог: ${message}.`
    }
    catalogRetry.hidden = false
  }
  renderCatalog()
  renderDetails()
}

function resetFilters(): void {
  searchInput.value = ''
  categorySelect.value = ''
  renderCatalog()
}

function handleSelect(event: Event): void {
  if (!(event instanceof CustomEvent)) {
    return
  }
  const detail: unknown = event.detail
  if (typeof detail !== 'object' || detail === null || !('id' in detail)) {
    return
  }
  if (typeof detail.id !== 'string') {
    return
  }
  selectedId = detail.id
  updateSelection()
  renderDetails()
}

export function startController(): void {
  searchInput.addEventListener('input', renderCatalog)
  categorySelect.addEventListener('change', renderCatalog)
  filtersReset.addEventListener('click', resetFilters)
  emptyReset.addEventListener('click', resetFilters)
  catalogRetry.addEventListener('click', () => {
    void loadCatalog()
  })
  catalogList.addEventListener('item-select', handleSelect)
  void loadCatalog()
}
