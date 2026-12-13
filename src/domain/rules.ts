import type { Category } from '../models/types.ts'

export const QUANTITY_MIN = 1
export const QUANTITY_MAX = 5

export const NAME_MIN = 2
export const NAME_MAX = 60

export const EMAIL_MAX = 120

export const COMMENT_MAX = 200

export const CATEGORY_LABELS: Record<Category, string> = {
  cameras: 'Камеры',
  lenses: 'Объективы',
  light: 'Свет',
}

export const FEATURE_LABEL = 'Для какой съемки'
