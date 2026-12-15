// Состояние интерфейса и обработка действий. R2–R6.
import { cancelBooking, createBooking, getBookings, getItems } from '../api/client.ts'
import { ItemCard } from '../components/item-card.ts'
import { CATEGORY_LABELS, FEATURE_LABEL } from '../domain/rules.ts'
import { checkComment, checkEmail, checkName, checkQuantityText } from '../domain/validation.ts'
import type { Booking, CatalogItem } from '../models/types.ts'
import { loadDraft, removeDraft, saveDraft } from '../storage/draft.ts'
import { loadFilters, saveFilters } from '../storage/filters.ts'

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
const filtersMessage = getElement('filters-message', HTMLElement)
const catalogCount = getElement('catalog-count', HTMLElement)
const catalogStatus = getElement('catalog-status', HTMLElement)
const catalogRetry = getElement('catalog-retry', HTMLButtonElement)
const catalogEmpty = getElement('catalog-empty', HTMLElement)
const emptyReset = getElement('empty-reset', HTMLButtonElement)
const catalogList = getElement('catalog-list', HTMLUListElement)
const detailsBody = getElement('details-body', HTMLElement)

const bookingForm = getElement('booking-form', HTMLFormElement)
const formItem = getElement('form-item', HTMLElement)
const nameInput = getElement('name', HTMLInputElement)
const emailInput = getElement('email', HTMLInputElement)
const quantityInput = getElement('quantity', HTMLInputElement)
const commentInput = getElement('comment', HTMLTextAreaElement)
const nameError = getElement('name-error', HTMLElement)
const emailError = getElement('email-error', HTMLElement)
const quantityError = getElement('quantity-error', HTMLElement)
const commentError = getElement('comment-error', HTMLElement)
const commentCounter = getElement('comment-counter', HTMLElement)
const submitButton = getElement('submit-button', HTMLButtonElement)
const draftSave = getElement('draft-save', HTMLButtonElement)
const formClear = getElement('form-clear', HTMLButtonElement)
const formMessage = getElement('form-message', HTMLElement)

const bookingsStatus = getElement('bookings-status', HTMLElement)
const bookingsRetry = getElement('bookings-retry', HTMLButtonElement)
const bookingsEmpty = getElement('bookings-empty', HTMLElement)
const bookingsList = getElement('bookings-list', HTMLUListElement)

let items: CatalogItem[] = []
let bookings: Booking[] = []
let selectedId = ''
let isSubmitting = false

function getSelectedItem(): CatalogItem | undefined {
  return items.find((item) => item.id === selectedId)
}

function getFilteredItems(): CatalogItem[] {
  const search = searchInput.value.trim().toLowerCase()
  const category = categorySelect.value

  return items.filter((item) => {
    const title = item.title.toLowerCase()
    const description = (item.feature ?? '').toLowerCase()

    const matchesSearch =
      title.includes(search) || description.includes(search)

    const matchesCategory =
      !category || item.category === category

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

async function loadCatalog(): Promise<boolean> {
  catalogStatus.textContent = 'Загрузка каталога...'
  catalogRetry.hidden = true
  let loaded = false
  try {
    items = await getItems()
    catalogStatus.textContent = items.length === 0 ? 'Каталог пуст.' : ''
    loaded = true
  } catch (error) {
    const message = error instanceof Error ? error.message : 'неизвестная ошибка'
    if (items.length > 0) {
      catalogStatus.textContent = `Не удалось обновить каталог: ${message}. Показаны старые данные.`
    } else {
      catalogStatus.textContent = `Не удалось загрузить каталог: ${message}.`
    }
    catalogRetry.hidden = false
  }

  if (loaded && selectedId !== '' && getSelectedItem() === undefined) {
    selectedId = ''
    formMessage.textContent =
      'Выбранный комплект больше недоступен. Остальные поля сохранены, выберите другой.'
  }
  renderCatalog()
  renderDetails()
  return loaded
}

function addBookingText(listItem: HTMLElement, className: string, text: string): void {
  const element = document.createElement('p')
  element.className = className
  element.textContent = text
  listItem.append(element)
}

function renderBookings(): void {
  bookingsEmpty.hidden = bookings.length > 0
  bookingsList.replaceChildren()
  for (const booking of bookings) {
    const item = items.find((oneItem) => oneItem.id === booking.itemId)
    const title = item === undefined ? booking.itemId : item.title
    const status = booking.status === 'active' ? 'Активна' : 'Отменена'
    const date = new Date(booking.createdAt).toLocaleString('ru-RU')

    const listItem = document.createElement('li')
    listItem.className = 'booking'
    listItem.dataset.testid = 'booking-item'
    addBookingText(listItem, 'booking__title', `${title}, ${booking.quantity} шт.`)
    addBookingText(listItem, 'booking__text', `${booking.name}, ${booking.email}`)
    if (booking.comment !== '') {
      addBookingText(listItem, 'booking__text', `Комментарий: ${booking.comment}`)
    }
    addBookingText(listItem, 'booking__text', `Статус: ${status}. Создана: ${date}`)

    if (booking.status === 'active') {
      const button = document.createElement('button')
      button.className = 'button booking__cancel'
      button.type = 'button'
      button.textContent = 'Отменить'
      button.dataset.id = booking.id
      button.dataset.testid = 'booking-cancel'
      listItem.append(button)
    }
    bookingsList.append(listItem)
  }
}

async function loadBookings(): Promise<boolean> {
  bookingsStatus.textContent = 'Загрузка заявок...'
  bookingsRetry.hidden = true
  let loaded = false
  try {
    bookings = await getBookings()
    bookingsStatus.textContent = ''
    loaded = true
  } catch (error) {
    const message = error instanceof Error ? error.message : 'неизвестная ошибка'
    bookingsStatus.textContent = `Не удалось загрузить заявки: ${message}.`
    bookingsRetry.hidden = false
  }
  renderBookings()
  return loaded
}

async function refreshData(): Promise<boolean> {
  const catalogLoaded = await loadCatalog()
  const bookingsLoaded = await loadBookings()
  return catalogLoaded && bookingsLoaded
}

async function handleCancel(button: HTMLButtonElement): Promise<void> {
  const id = button.dataset.id
  if (id === undefined) {
    return
  }
  button.disabled = true
  bookingsStatus.textContent = 'Отмена заявки...'
  try {
    await cancelBooking(id)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'неизвестная ошибка'
    bookingsStatus.textContent = `Заявка не отменена: ${message}`
    button.disabled = false
    return
  }
  const loaded = await refreshData()
  if (loaded) {
    bookingsStatus.textContent = 'Заявка отменена.'
  } else {
    bookingsStatus.textContent =
      'Заявка отменена, но обновить данные не удалось. Нажмите «Повторить».'
  }
}

function handleBookingsClick(event: Event): void {
  if (!(event.target instanceof HTMLElement)) {
    return
  }
  const button = event.target.closest('.booking__cancel')
  if (button instanceof HTMLButtonElement) {
    void handleCancel(button)
  }
}

function storeFilters(): void {
  filtersMessage.textContent = saveFilters({
    search: searchInput.value,
    category: categorySelect.value,
  })
}

function handleFiltersChange(): void {
  renderCatalog()
  storeFilters()
}

function resetFilters(): void {
  searchInput.value = ''
  categorySelect.value = ''
  handleFiltersChange()
}

function restoreFilters(): void {
  const result = loadFilters()
  filtersMessage.textContent = result.error
  if (result.filters !== null) {
    searchInput.value = result.filters.search
    categorySelect.value = result.filters.category
  }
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

function readValue(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === 'string' ? value : ''
}

function showFieldError(
  input: HTMLInputElement | HTMLTextAreaElement,
  errorElement: HTMLElement,
  message: string,
): void {
  errorElement.textContent = message
  input.setAttribute('aria-invalid', String(message !== ''))
}
function updateCommentCounter(): void {
  commentCounter.textContent =
    `Комментарий: ${commentInput.value.length} / 200`
}

function clearFields(): void {
  nameInput.value = ''
  emailInput.value = ''
  quantityInput.value = '1'
  commentInput.value = ''
  updateCommentCounter()
  showFieldError(nameInput, nameError, '')
  showFieldError(emailInput, emailError, '')
  showFieldError(quantityInput, quantityError, '')
  showFieldError(commentInput, commentError, '')
}

async function handleSubmit(event: Event): Promise<void> {
  event.preventDefault()
  if (isSubmitting) {
    return
  }

  const formData = new FormData(bookingForm)
  const name = readValue(formData, 'name')
  const email = readValue(formData, 'email')
  const quantityText = readValue(formData, 'quantity')
  const comment = readValue(formData, 'comment')

  showFieldError(nameInput, nameError, checkName(name))
  showFieldError(emailInput, emailError, checkEmail(email))
  showFieldError(quantityInput, quantityError, checkQuantityText(quantityText))
  showFieldError(commentInput, commentError, checkComment(comment))

  const item = getSelectedItem()
  if (item === undefined) {
    formMessage.textContent = 'Выберите комплект в каталоге.'
    return
  }

  const firstInvalid = bookingForm.querySelector('[aria-invalid="true"]')
  if (firstInvalid instanceof HTMLElement) {
    formMessage.textContent = 'Исправьте ошибки в форме.'
    firstInvalid.focus()
    return
  }

  isSubmitting = true
  submitButton.disabled = true
  formMessage.textContent = 'Отправка заявки...'
  try {
    const booking = await createBooking({
      itemId: item.id,
      name,
      email,
      quantity: Number(quantityText.trim()),
      comment,
    })
    clearFields()
    removeDraft()
    formMessage.textContent = `Заявка создана: ${item.title}, ${booking.quantity} шт.`
    const loaded = await refreshData()
    if (!loaded) {
      formMessage.textContent =
        'Заявка создана, но обновить данные не удалось. Нажмите «Повторить».'
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'неизвестная ошибка'
    formMessage.textContent = `Заявка не создана: ${message}`
  } finally {
    isSubmitting = false
    submitButton.disabled = false
  }
}

function handleDraftSave(): void {
  const error = saveDraft({
    itemId: selectedId,
    name: nameInput.value,
    email: emailInput.value,
    quantity: quantityInput.value,
    comment: commentInput.value,
  })
  formMessage.textContent = error === '' ? 'Черновик сохранен.' : error
}

function handleFormClear(): void {
  clearFields()
  selectedId = ''
  removeDraft()
  updateSelection()
  renderDetails()
  formMessage.textContent = 'Форма очищена.'
}

function restoreDraft(): void {
  const result = loadDraft()
  formMessage.textContent = result.error
  if (result.draft === null) {
    return
  }
  
  selectedId = result.draft.itemId
  nameInput.value = result.draft.name
  emailInput.value = result.draft.email
  quantityInput.value = result.draft.quantity
  commentInput.value = result.draft.comment
  formMessage.textContent = 'Черновик восстановлен.'
}

export function startController(): void {
  restoreFilters()
  restoreDraft()
commentInput.addEventListener('input', updateCommentCounter)
updateCommentCounter()
  searchInput.addEventListener('input', handleFiltersChange)
  categorySelect.addEventListener('change', handleFiltersChange)
  filtersReset.addEventListener('click', resetFilters)
  emptyReset.addEventListener('click', resetFilters)
  catalogRetry.addEventListener('click', () => {
    void loadCatalog()
  })
  catalogList.addEventListener('item-select', handleSelect)

  bookingForm.addEventListener('submit', (event) => {
    void handleSubmit(event)
  })
  draftSave.addEventListener('click', handleDraftSave)
  formClear.addEventListener('click', handleFormClear)

  bookingsRetry.addEventListener('click', () => {
    void loadBookings()
  })
  bookingsList.addEventListener('click', handleBookingsClick)

  void refreshData()
}
