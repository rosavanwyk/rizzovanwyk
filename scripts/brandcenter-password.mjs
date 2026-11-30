// Sets the password for a client brand center.
// Usage: node scripts/brandcenter-password.mjs <client> <password>
// Stores only a one-way hash in private/brandcenter/passwords.json; commit and push to apply.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

const [client, password] = process.argv.slice(2)
if (!client || !password) {
  console.error('Usage: node scripts/brandcenter-password.mjs <client> <password>')
  process.exit(1)
}
const sha256 = (s) => createHash('sha256').update(s).digest('hex')
const file = 'private/brandcenter/passwords.json'
let all = {}
try { all = JSON.parse(readFileSync(file, 'utf8')) } catch {}
all[client] = sha256(sha256(`brandcenter:${client}:${password}`))
writeFileSync(file, JSON.stringify(all, null, 2) + '\n')
console.log(`Password set for ${client}. Commit and push to put it live.`)
