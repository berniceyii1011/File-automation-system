import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs/promises'
import path from 'path'
import { getServerSession } from 'next-auth'

// We need to import the auth config from the correct place.
// Since your auth is defined in app/api/auth/[...nextauth]/route.ts,
// create a separate file `lib/auth.ts` as shown below.
// For now, we'll use a helper function that gets the session directly.
async function getSession() {
  const { auth } = await import('@/app/api/auth/[...nextauth]/route')
  return auth()
}

const TEMPLATES_FILE = path.join(process.cwd(), 'data', 'templates.json')

async function readTemplates() {
  try {
    await fs.mkdir(path.dirname(TEMPLATES_FILE), { recursive: true })
    const raw = await fs.readFile(TEMPLATES_FILE, 'utf-8')
    return JSON.parse(raw)
  } catch {
    return []
  }
}

async function writeTemplates(templates: any[]) {
  await fs.mkdir(path.dirname(TEMPLATES_FILE), { recursive: true })
  await fs.writeFile(TEMPLATES_FILE, JSON.stringify(templates, null, 2))
}

export async function GET() {
  const templates = await readTemplates()
  return NextResponse.json(templates)
}

export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session?.accessToken) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await req.json()
  const { name, description, requiredItems } = body
  if (!name || !requiredItems || !Array.isArray(requiredItems)) {
    return NextResponse.json({ error: 'Missing name or requiredItems array' }, { status: 400 })
  }

  const templates = await readTemplates()
  const newTemplate = {
    id: Date.now().toString(),
    name,
    description: description || '',
    requiredItems,
    createdAt: new Date().toISOString(),
  }
  templates.push(newTemplate)
  await writeTemplates(templates)
  return NextResponse.json(newTemplate, { status: 201 })
}

export async function PUT(req: NextRequest) {
  const session = await getSession()
  if (!session?.accessToken) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await req.json()
  const { id, name, description, requiredItems } = body
  if (!id || !name || !requiredItems || !Array.isArray(requiredItems)) {
    return NextResponse.json({ error: 'Invalid data' }, { status: 400 })
  }

  const templates = await readTemplates()
  const index = templates.findIndex((t: any) => t.id === id)
  if (index === -1) {
    return NextResponse.json({ error: 'Template not found' }, { status: 404 })
  }
  templates[index] = { ...templates[index], name, description, requiredItems, updatedAt: new Date().toISOString() }
  await writeTemplates(templates)
  return NextResponse.json(templates[index])
}

export async function DELETE(req: NextRequest) {
  const session = await getSession()
  if (!session?.accessToken) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const id = req.nextUrl.searchParams.get('id')
  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 })
  }
  let templates = await readTemplates()
  templates = templates.filter((t: any) => t.id !== id)
  await writeTemplates(templates)
  return NextResponse.json({ success: true })
}