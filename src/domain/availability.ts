// Расчёт остатка. R5, R6; проверки U1–U2.
import type { Booking, Item } from '../models/types.ts'

export function getRemaining(item: Item, bookings: Booking[]): number {
  let taken = 0
  for (const booking of bookings) {
    if (booking.itemId === item.id && booking.status === 'active') {
      taken = taken + booking.quantity
    }
  }
  return item.capacity - taken
}

export function canBook(quantity: number, remaining: number): boolean {
  return quantity <= remaining
}
