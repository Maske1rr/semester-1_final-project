// HTTP-клиент. R3, R5, R8; проверка U4.
import type { Booking, BookingInput, CatalogItem, Category } from '../models/types.ts'

export class ApiError extends Error {
  status: number
  code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isCategory(value: unknown): value is Category {
  return value === 'cameras' || value === 'lenses' || value === 'light'
}

export function isCatalogItem(value: unknown): value is CatalogItem {
  return (
    isObject(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    isCategory(value.category) &&
    typeof value.description === 'string' &&
    typeof value.feature === 'string' &&
    typeof value.capacity === 'number' &&
    typeof value.remaining === 'number'
  )
}

export function isBooking(value: unknown): value is Booking {
  return (
    isObject(value) &&
    typeof value.id === 'string' &&
    typeof value.itemId === 'string' &&
    typeof value.name === 'string' &&
    typeof value.email === 'string' &&
    typeof value.quantity === 'number' &&
    typeof value.comment === 'string' &&
    (value.status === 'active' || value.status === 'cancelled') &&
    typeof value.createdAt === 'string'
  )
}

function badResponse(): ApiError {
  return new ApiError(0, 'BAD_RESPONSE', 'Сервер вернул данные в неожиданном формате')
}

async function request(path: string, options?: RequestInit): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(path, options)
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Сервер недоступен')
  }

  let data: unknown
  try {
    data = await response.json()
  } catch {
    data = undefined
  }

  if (!response.ok) {
    if (isObject(data) && isObject(data.error) && typeof data.error.message === 'string') {
      const code = typeof data.error.code === 'string' ? data.error.code : 'HTTP_ERROR'
      throw new ApiError(response.status, code, data.error.message)
    }
    throw new ApiError(response.status, 'HTTP_ERROR', `Ошибка сервера ${response.status}`)
  }
  return data
}

export async function getItems(): Promise<CatalogItem[]> {
  const data = await request('/api/items')
  if (!Array.isArray(data) || !data.every(isCatalogItem)) {
    throw badResponse()
  }
  return data
}

export async function getBookings(): Promise<Booking[]> {
  const data = await request('/api/bookings')
  if (!Array.isArray(data) || !data.every(isBooking)) {
    throw badResponse()
  }
  return data
}

export async function createBooking(input: BookingInput): Promise<Booking> {
  const data = await request('/api/bookings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!isBooking(data)) {
    throw badResponse()
  }
  return data
}

export async function cancelBooking(id: string): Promise<Booking> {
  const data = await request(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'cancelled' }),
  })
  if (!isBooking(data)) {
    throw badResponse()
  }
  return data
}
