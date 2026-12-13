// Проверка входных данных. R4, R6, R8; проверки U2–U3.
import type { Category } from '../models/types.ts'
import { COMMENT_MAX, EMAIL_MAX, NAME_MAX, NAME_MIN, QUANTITY_MAX, QUANTITY_MIN } from './rules.ts'

export function checkName(value: string): string {
  const name = value.trim()
  if (name.length < NAME_MIN || name.length > NAME_MAX) {
    return `Имя: от ${NAME_MIN} до ${NAME_MAX} символов`
  }
  return ''
}

export function checkEmail(value: string): string {
  const email = value.trim()
  if (email.length === 0) {
    return 'Укажите email'
  }
  if (email.length > EMAIL_MAX) {
    return `Email: не длиннее ${EMAIL_MAX} символов`
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Email в формате имя@почта.ru'
  }
  return ''
}

export function checkQuantity(value: number): string {
  if (!Number.isInteger(value) || value < QUANTITY_MIN || value > QUANTITY_MAX) {
    return `Количество: целое число от ${QUANTITY_MIN} до ${QUANTITY_MAX}`
  }
  return ''
}

export function checkQuantityText(value: string): string {
  const text = value.trim()
  if (text === '') {
    return 'Укажите количество'
  }
  if (!/^\d+$/.test(text)) {
    return `Количество: целое число от ${QUANTITY_MIN} до ${QUANTITY_MAX}`
  }
  return checkQuantity(Number(text))
}

export function checkComment(value: string): string {
  if (value.length > COMMENT_MAX) {
    return `Комментарий: не длиннее ${COMMENT_MAX} символов`
  }
  return ''
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isCategory(value: unknown): value is Category {
  return value === 'cameras' || value === 'lenses' || value === 'light'
}
