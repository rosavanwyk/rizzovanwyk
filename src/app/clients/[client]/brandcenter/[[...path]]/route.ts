import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { cookies } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'
import {
  BRANDCENTER_ROOT,
  basePath,
  clientVerifier,
  cookieName,
  isSignedIn,
  loginPage,
  sessionCookie,
  signIn,
} from '@/lib/brandcenter'

// Serves a client's brand center (a static site in private/brandcenter/<client>/)
// only to visitors who have entered that client's password.

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Params = { params: Promise<{ client: string; path?: string[] }> }

const NO_INDEX = { 'X-Robots-Tag': 'noindex, nofollow' }

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.pdf': 'application/pdf',
  '.zip': 'application/zip',
}

const notFound = () => new NextResponse('Not found', { status: 404, headers: NO_INDEX })

const html = (body: string, status = 200) =>
  new NextResponse(body, {
    status,
    headers: { ...NO_INDEX, 'Content-Type': TYPES['.html'], 'Cache-Control': 'private, no-store' },
  })

// The brand center uses relative paths ("assets/…"). Its page lives at
// /clients/<client>/brandcenter (no trailing slash), so make them absolute.
function absolutise(text: string, base: string) {
  return text.replace(/(["'(])(\.\/)?(assets|build|downloads)\//g, `$1${base}/$3/`)
}

function indexHtml(source: string, base: string) {
  return absolutise(source, base)
    .replace(/(href|src)="(styles\.css|app\.js|content\.json)"/g, `$1="${base}/$2"`)
    .replace('<head>', '<head>\n<meta name="robots" content="noindex, nofollow">')
    .replace(
      /<script src="[^"]*app\.js"><\/script>/,
      (tag) => `<script>window.TIB_CONTENT_URL = ${JSON.stringify(`${base}/content.json`)};</script>\n${tag}`,
    )
}

export async function GET(_req: NextRequest, { params }: Params) {
  const { client, path: parts = [] } = await params
  const verifier = clientVerifier(client)
  if (!verifier) return notFound()

  const signedIn = isSignedIn(verifier, (await cookies()).get(cookieName(client))?.value)
  if (!signedIn) {
    return parts.length === 0 ? html(loginPage(client), 401) : new NextResponse('Unauthorized', { status: 401, headers: NO_INDEX })
  }

  const root = path.join(BRANDCENTER_ROOT, client)
  const file = path.resolve(root, ...(parts.length ? parts : ['index.html']))
  if (!file.startsWith(root + path.sep)) return notFound()

  const ext = path.extname(file).toLowerCase()
  const type = TYPES[ext]
  if (!type) return notFound()

  let data: Buffer
  try {
    data = await readFile(file)
  } catch {
    return notFound()
  }

  const base = basePath(client)
  let body: Buffer | string = data
  if (parts.length === 0) body = indexHtml(data.toString('utf8'), base)
  else if (ext === '.json' || ext === '.js' || ext === '.css') body = absolutise(data.toString('utf8'), base)

  return new NextResponse(body as BodyInit, {
    headers: {
      ...NO_INDEX,
      'Content-Type': type,
      // Page, scripts, styles and content always load fresh so updates show straight away;
      // images and fonts may be cached by the visitor's browser (never by shared caches).
      'Cache-Control': ['.html', '.js', '.css', '.json'].includes(ext) || parts.length === 0
        ? 'private, no-cache'
        : 'private, max-age=3600',
    },
  })
}

export async function POST(req: NextRequest, { params }: Params) {
  const { client, path: parts = [] } = await params
  const verifier = clientVerifier(client)
  if (!verifier || parts.length > 0) return notFound()

  const form = await req.formData().catch(() => null)
  const attempt = form?.get('password')
  const token = typeof attempt === 'string' ? signIn(client, verifier, attempt) : null
  if (!token) {
    // Small pause to slow down guessing.
    await new Promise((r) => setTimeout(r, 800))
    return html(loginPage(client, true), 401)
  }

  const res = NextResponse.redirect(new URL(basePath(client), req.url), 303)
  res.cookies.set(sessionCookie(client, token))
  return res
}
