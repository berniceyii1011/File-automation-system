import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs/promises'
import path from 'path'

const RULES_FILE = path.join(process.cwd(), 'data', 'rules.json')

async function readRules() {
  try {
    await fs.mkdir(path.dirname(RULES_FILE), { recursive: true })
    const raw = await fs.readFile(RULES_FILE, 'utf-8')
    return JSON.parse(raw)
  } catch {
    return []
  }
}

async function writeRules(rules: any[]) {
  await fs.mkdir(path.dirname(RULES_FILE), { recursive: true })
  await fs.writeFile(RULES_FILE, JSON.stringify(rules, null, 2))
}

export async function GET() {
  const rules = await readRules()
  return NextResponse.json(rules)
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const rules = await readRules()
  const newRule = { ...body, id: Date.now().toString(), createdAt: new Date().toISOString() }
  rules.push(newRule)
  await writeRules(rules)
  return NextResponse.json(newRule, { status: 201 })
}

export async function PATCH(req: NextRequest) {
  const body = await req.json()
  const rules = await readRules()
  const idx = rules.findIndex((r: any) => r.id === body.id)
  if (idx === -1) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  rules[idx] = { ...rules[idx], ...body }
  await writeRules(rules)
  return NextResponse.json(rules[idx])
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id')
  const rules = await readRules()
  const filtered = rules.filter((r: any) => r.id !== id)
  await writeRules(filtered)
  return NextResponse.json({ message: 'Deleted' })
}

export const dynamic = 'force-dynamic'
