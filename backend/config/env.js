import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true })

export const port = Number(process.env.PORT || 5000)
export const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173'

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535')
}
