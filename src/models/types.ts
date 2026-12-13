// Модель предложений и заявок. R6, R8.
export type Category = 'cameras' | 'lenses' | 'light'

export type BookingStatus = 'active' | 'cancelled'

export type Item = {
  id: string
  title: string
  category: Category
  description: string
  feature: string
  capacity: number
}

export type CatalogItem = Item & {
  remaining: number
}

export type Booking = {
  id: string
  itemId: string
  name: string
  email: string
  quantity: number
  comment: string
  status: BookingStatus
  createdAt: string
}

export type BookingInput = {
  itemId: string
  name: string
  email: string
  quantity: number
  comment: string
}
