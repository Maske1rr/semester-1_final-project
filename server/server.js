import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, resolve } from 'node:path'
import { getRemaining, canBook } from '../src/domain/availability.ts'
import { checkComment, checkEmail, checkName } from '../src/domain/validation.ts'
import { DIST_DIR, PORT } from './config.js'
import { readDb, writeDb } from './storage.js'

const BOOKING_FIELDS = ['itemId', 'name', 'email', 'quantity', 'comment']

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(data))
}

function sendError(res, status, code, message) {
  sendJson(res, status, { error: { code, message } })
}

function sendMethodNotAllowed(res, allow) {
  res.setHeader('Allow', allow)
  sendError(res, 405, 'METHOD_NOT_ALLOWED', `Разрешены методы: ${allow}`)
}

function isJsonRequest(req) {
  const contentType = req.headers['content-type'] ?? ''
  return contentType.split(';')[0].trim().toLowerCase() === 'application/json'
}

async function readBody(req) {
  const chunks = []
  for await (const chunk of req) {
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf-8')
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function withRemaining(item, bookings) {
  return { ...item, remaining: getRemaining(item, bookings) }
}

function checkServerQuantity(value) {
  if (!Number.isInteger(value) || value < 1 || value > 3) {
    return 'Количество: целое число от 1 до 3'
  }
  return ''
}

function checkBookingBody(body) {
  if (!isObject(body)) {
    return 'Тело запроса должно быть объектом'
  }
  for (const key of Object.keys(body)) {
    if (!BOOKING_FIELDS.includes(key)) {
      return `Неизвестное поле: ${key}`
    }
  }
  if (typeof body.itemId !== 'string' || body.itemId === '') {
    return 'Поле itemId должно быть непустой строкой'
  }
  if (typeof body.name !== 'string') {
    return 'Поле name должно быть строкой'
  }
  if (checkName(body.name) !== '') {
    return checkName(body.name)
  }
  if (typeof body.email !== 'string') {
    return 'Поле email должно быть строкой'
  }
  if (checkEmail(body.email) !== '') {
    return checkEmail(body.email)
  }
  if (typeof body.quantity !== 'number') {
    return 'Поле quantity должно быть числом'
  }

  const quantityError = checkServerQuantity(body.quantity)
  if (quantityError !== '') {
    return quantityError
  }

  if (body.comment !== undefined) {
    if (typeof body.comment !== 'string') {
      return 'Поле comment должно быть строкой'
    }
    if (checkComment(body.comment) !== '') {
      return checkComment(body.comment)
    }
  }
  return ''
}

function checkCancelBody(body) {
  if (!isObject(body)) {
    return 'Тело запроса должно быть объектом'
  }
  const keys = Object.keys(body)
  if (keys.length !== 1 || keys[0] !== 'status' || body.status !== 'cancelled') {
    return 'Можно передать только {"status":"cancelled"}'
  }
  return ''
}

async function parseJsonBody(req, res) {
  if (!isJsonRequest(req)) {
    sendError(res, 415, 'UNSUPPORTED_MEDIA_TYPE', 'Нужен Content-Type: application/json')
    return undefined
  }
  const text = await readBody(req)
  try {
    return JSON.parse(text)
  } catch {
    sendError(res, 400, 'INVALID_JSON', 'Тело запроса не является JSON')
    return undefined
  }
}

async function createBooking(req, res) {
  const body = await parseJsonBody(req, res)
  if (body === undefined) {
    return
  }

  const error = checkBookingBody(body)
  if (error !== '') {
    sendError(res, 400, 'VALIDATION_ERROR', error)
    return
  }

  const db = await readDb()
  const item = db.items.find((oneItem) => oneItem.id === body.itemId)
  if (item === undefined) {
    sendError(res, 404, 'NOT_FOUND', 'Комплект не найден')
    return
  }

  const remaining = getRemaining(item, db.bookings)
  if (!canBook(body.quantity, remaining)) {
    sendError(res, 409, 'CAPACITY_EXCEEDED', `Свободно только ${remaining}`)
    return
  }

  const booking = {
    id: randomUUID(),
    itemId: item.id,
    name: body.name.trim(),
    email: body.email.trim(),
    quantity: body.quantity,
    comment: body.comment ?? '',
    status: 'active',
    createdAt: new Date().toISOString(),
  }
  db.bookings.push(booking)
  await writeDb(db)
  sendJson(res, 201, booking)
}

async function cancelBooking(req, res, id) {
  const body = await parseJsonBody(req, res)
  if (body === undefined) {
    return
  }

  const error = checkCancelBody(body)
  if (error !== '') {
    sendError(res, 400, 'VALIDATION_ERROR', error)
    return
  }

  const db = await readDb()
  const booking = db.bookings.find((oneBooking) => oneBooking.id === id)
  if (booking === undefined) {
    sendError(res, 404, 'NOT_FOUND', 'Заявка не найдена')
    return
  }

  if (booking.status !== 'cancelled') {
    booking.status = 'cancelled'
    await writeDb(db)
  }
  sendJson(res, 200, booking)
}

async function sendStatic(req, res, path) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendMethodNotAllowed(res, 'GET, HEAD')
    return
  }
  const distPath = resolve(DIST_DIR)
  const filePath = resolve(join(distPath, path === '/' ? 'index.html' : path))
  if (!filePath.startsWith(distPath)) {
    sendError(res, 404, 'NOT_FOUND', 'Файл не найден')
    return
  }
  let data
  try {
    data = await readFile(filePath)
  } catch {
    sendError(res, 404, 'NOT_FOUND', 'Файл не найден')
    return
  }
  const contentType = CONTENT_TYPES[extname(filePath)] ?? 'application/octet-stream'
  res.writeHead(200, { 'Content-Type': contentType })
  res.end(req.method === 'HEAD' ? undefined : data)
}

async function handleRequest(req, res) {
  const path = new URL(req.url, 'http://localhost').pathname

  if (path === '/api/items') {
    if (req.method !== 'GET') {
      sendMethodNotAllowed(res, 'GET')
      return
    }
    const db = await readDb()
    sendJson(
      res,
      200,
      db.items.map((item) => withRemaining(item, db.bookings)),
    )
    return
  }

  if (path.startsWith('/api/items/')) {
    if (req.method !== 'GET') {
      sendMethodNotAllowed(res, 'GET')
      return
    }
    const id = path.slice('/api/items/'.length)
    const db = await readDb()
    const item = db.items.find((oneItem) => oneItem.id === id)
    if (item === undefined) {
      sendError(res, 404, 'NOT_FOUND', 'Комплект не найден')
      return
    }
    sendJson(res, 200, withRemaining(item, db.bookings))
    return
  }

  if (path === '/api/bookings') {
    if (req.method === 'GET') {
      const db = await readDb()
      sendJson(res, 200, [...db.bookings].reverse())
      return
    }
    if (req.method === 'POST') {
      await createBooking(req, res)
      return
    }
    sendMethodNotAllowed(res, 'GET, POST')
    return
  }

  if (path.startsWith('/api/bookings/')) {
    if (req.method !== 'PATCH') {
      sendMethodNotAllowed(res, 'PATCH')
      return
    }
    const id = path.slice('/api/bookings/'.length)
    await cancelBooking(req, res, id)
    return
  }

  if (path.startsWith('/api/')) {
    sendError(res, 404, 'NOT_FOUND', 'Маршрут не найден')
    return
  }

  await sendStatic(req, res, path)
}

const server = createServer(async (req, res) => {
  try {
    await handleRequest(req, res)
  } catch (error) {
    console.error(error)
    if (!res.headersSent) {
      sendError(res, 500, 'STORAGE_ERROR', 'Ошибка чтения или записи данных')
    }
  }
})

try {
  await readDb()
} catch (error) {
  console.error('Не удалось прочитать файл данных:', error.message)
  process.exit(1)
}

server.listen(PORT, () => {
  console.log(`Сервер запущен: http://localhost:${PORT}`)
})
