import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { DATA_FILE, SEED_FILE } from './config.js'

export async function readDb() {
  let text
  try {
    text = await readFile(DATA_FILE, 'utf-8')
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error
    }
    await mkdir(dirname(DATA_FILE), { recursive: true })
    await copyFile(SEED_FILE, DATA_FILE)
    text = await readFile(DATA_FILE, 'utf-8')
  }

  const db = JSON.parse(text)
  if (typeof db !== 'object' || db === null) {
    throw new Error('Файл данных должен содержать объект')
  }
  if (!Array.isArray(db.items) || !Array.isArray(db.bookings)) {
    throw new Error('В файле данных нет списков items и bookings')
  }
  return db
}

export async function writeDb(db) {
  const tempFile = DATA_FILE + '.tmp'
  await writeFile(tempFile, JSON.stringify(db, null, 2) + '\n')
  await rename(tempFile, DATA_FILE)
}
