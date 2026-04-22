import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs/promises'
import path from 'path'
import { auth } from '@/app/api/auth/[...nextauth]/route'

const REPORTS_FILE = path.join(process.cwd(), 'data', 'reports.json')

interface Report {
  id: string
  scannedAt: string
  [key: string]: any
}

async function readReports(): Promise<Report[]> {
  try {
    await fs.mkdir(path.dirname(REPORTS_FILE), { recursive: true })
    const raw = await fs.readFile(REPORTS_FILE, 'utf-8')
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

async function writeReports(reports: Report[]) {
  await fs.mkdir(path.dirname(REPORTS_FILE), { recursive: true })
  await fs.writeFile(REPORTS_FILE, JSON.stringify(reports, null, 2))
}

export async function GET() {
  const reports = await readReports()
  // Safe sort: handle missing or invalid scannedAt
  reports.sort((a, b) => {
    const dateA = a.scannedAt ? new Date(a.scannedAt).getTime() : 0
    const dateB = b.scannedAt ? new Date(b.scannedAt).getTime() : 0
    return dateB - dateA
  })
  return NextResponse.json(reports)
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.accessToken) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await req.json()
  const newReport: Report = {
    id: Date.now().toString(),
    scannedAt: body.scannedAt || new Date().toISOString(),
    ...body,
  }
  const reports = await readReports()
  reports.push(newReport)
  await writeReports(reports)
  return NextResponse.json(newReport, { status: 201 })
}

export async function DELETE(req: NextRequest) {
  const session = await auth()
  if (!session?.accessToken) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const id = req.nextUrl.searchParams.get('id')
  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 })
  }
  let reports = await readReports()
  reports = reports.filter((r) => r.id !== id)
  await writeReports(reports)
  return NextResponse.json({ success: true })
}