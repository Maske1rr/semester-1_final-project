import { copyFile, mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import { DATA_FILE, SEED_FILE } from './config.js'

await mkdir(dirname(DATA_FILE), { recursive: true })
await copyFile(SEED_FILE, DATA_FILE)
console.log(`Данные сброшены: ${DATA_FILE}`)
