import 'server-only'
import { createHash, timingSafeEqual } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

// Password-protected client brand centers, served at /clients/<client>/brandcenter.
// Files live in private/brandcenter/<client>/ (outside public/, so nothing is
// reachable without signing in).

export const BRANDCENTER_ROOT = path.join(process.cwd(), 'private', 'brandcenter')

const COOKIE_DAYS = 30

// How the password is checked: the sign-in cookie is a hash of the password,
// and the site stores only a hash *of that hash* (private/brandcenter/passwords.json).
// So the stored value can't be turned back into the password or a valid cookie,
// even if someone reads the code. An environment variable
// BRANDCENTER_PASSWORD_<CLIENT> (e.g. BRANDCENTER_PASSWORD_TIB), if set, takes
// priority. With neither, the brand center returns 404.
// Changing the password signs everyone out.
//
// New password:  node scripts/brandcenter-password.mjs <client> <password>

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')
const cookieToken = (client: string, password: string) => sha256(`brandcenter:${client}:${password}`)

function storedVerifiers(): Record<string, string> {
  try {
    return JSON.parse(readFileSync(path.join(BRANDCENTER_ROOT, 'passwords.json'), 'utf8'))
  } catch {
    return {}
  }
}

/** The value a valid sign-in must hash to, or null if this brand center doesn't exist. */
export function clientVerifier(client: string): string | null {
  if (!/^[a-z0-9-]+$/.test(client)) return null
  if (!existsSync(path.join(BRANDCENTER_ROOT, client, 'index.html'))) return null
  const fromEnv = process.env[`BRANDCENTER_PASSWORD_${client.toUpperCase().replace(/-/g, '_')}`]
  if (fromEnv) return sha256(cookieToken(client, fromEnv))
  const stored = storedVerifiers()[client]
  return typeof stored === 'string' && /^[0-9a-f]{64}$/.test(stored) ? stored : null
}

export const basePath = (client: string) => `/clients/${client}/brandcenter`
export const cookieName = (client: string) => `brandcenter_${client}`

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

export function isSignedIn(verifier: string, cookieValue: string | undefined) {
  return !!cookieValue && safeEqual(sha256(cookieValue), verifier)
}

/** Returns the cookie value if the password is right, otherwise null. */
export function signIn(client: string, verifier: string, attempt: string) {
  const token = cookieToken(client, attempt)
  return safeEqual(sha256(token), verifier) ? token : null
}

export function sessionCookie(client: string, token: string) {
  return {
    name: cookieName(client),
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: basePath(client),
    maxAge: COOKIE_DAYS * 24 * 60 * 60,
  }
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export function loginPage(client: string, error = false) {
  const action = basePath(client)
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Brand center · Rizzo / van Wyk</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>
  @font-face { font-family: RVW; src: url(/fonts/RVW-SemiBold.woff2) format('woff2'); font-weight: 600; font-display: swap; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; }
  body { background: #000; color: #fff; font: 16px/1.5 system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif;
         display: grid; place-items: center; padding: 24px; }
  main { width: 100%; max-width: 360px; }
  .brand { font-family: RVW, system-ui, sans-serif; font-weight: 600; text-transform: uppercase; letter-spacing: .02em;
           font-size: 14px; margin: 0 0 48px; }
  .brand a { color: inherit; text-decoration: none; }
  h1 { font-size: 28px; line-height: 1.2; font-weight: 500; margin: 0 0 8px; }
  p { margin: 0 0 32px; color: #a3a3a3; }
  label { display: block; font-size: 14px; margin-bottom: 8px; }
  input { width: 100%; height: 48px; padding: 0 14px; font: inherit; color: #fff; background: #111;
          border: 1px solid #404040; border-radius: 6px; }
  input:focus { outline: 2px solid #fff; outline-offset: 2px; border-color: #fff; }
  input[aria-invalid="true"] { border-color: #f87171; }
  .error { color: #fca5a5; font-size: 14px; margin: 8px 0 0; }
  button { margin-top: 24px; width: 100%; height: 48px; font: inherit; font-weight: 600; color: #000; background: #fff;
           border: 0; border-radius: 6px; cursor: pointer; }
  button:hover { background: #e5e5e5; }
  button:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
</style>
</head>
<body>
<main>
  <div class="brand"><a href="/">Rizzo / van Wyk</a></div>
  <h1>Brand center</h1>
  <p>This area is private. Enter the password you were given to continue.</p>
  <form method="post" action="${esc(action)}">
    <label for="password">Password</label>
    <input id="password" name="password" type="password" autocomplete="current-password" required autofocus
      ${error ? 'aria-invalid="true" aria-describedby="password-error"' : ''}>
    ${error ? '<p class="error" id="password-error" role="alert">That password isn’t right. Please try again.</p>' : ''}
    <button type="submit">Continue</button>
  </form>
</main>
</body>
</html>`
}
