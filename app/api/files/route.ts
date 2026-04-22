import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/app/api/auth/[...nextauth]/route'
import {
  listOneDriveFolder,
  createOneDriveFolder,
  renameOneDriveItem,
  moveOneDriveItem,
  deleteOneDriveItem,
  getOneDriveItemId,
} from '@/lib/graph'

// Helper: get access token from session or return 401
async function getToken(): Promise<{ token: string } | NextResponse> {
  const session = await auth() as any
  if (!session?.accessToken) {
    return NextResponse.json({ error: 'Not authenticated. Please sign in.' }, { status: 401 })
  }
  return { token: session.accessToken }
}

// GET /api/files?path=/Some/Folder
// Returns the children of that OneDrive folder
export async function GET(req: NextRequest) {
  const result = await getToken()
  if (result instanceof NextResponse) return result
  const { token } = result

  const folderPath = req.nextUrl.searchParams.get('path') || '/'

  try {
    const items = await listOneDriveFolder(token, folderPath)
    return NextResponse.json({ data: items })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 })
  }
}

// POST /api/files
// body: { action: 'createFolder', path: '/parent-path', name: 'New Folder' }
//       { action: 'rename',       id: '<item-id>',      newName: 'New Name' }
//       { action: 'move',         id: '<item-id>',      destination: '/target/path' }
export async function POST(req: NextRequest) {
  const result = await getToken()
  if (result instanceof NextResponse) return result
  const { token } = result

  const body = await req.json()
  const { action } = body

  try {
    if (action === 'createFolder') {
      await createOneDriveFolder(token, body.path || '/', body.name)
      return NextResponse.json({ message: 'Folder created in OneDrive' }, { status: 201 })
    }

    if (action === 'rename') {
      await renameOneDriveItem(token, body.id, body.newName)
      return NextResponse.json({ message: 'Renamed in OneDrive' })
    }

    if (action === 'move') {
      const destinationId = await getOneDriveItemId(token, body.destination)
      await moveOneDriveItem(token, body.id, destinationId)
      return NextResponse.json({ message: 'Moved in OneDrive' })
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

// DELETE /api/files?id=<item-id>
export async function DELETE(req: NextRequest) {
  const result = await getToken()
  if (result instanceof NextResponse) return result
  const { token } = result

  const itemId = req.nextUrl.searchParams.get('id')
  if (!itemId) {
    return NextResponse.json({ error: 'id is required' }, { status: 400 })
  }

  try {
    await deleteOneDriveItem(token, itemId)
    // Return 200 with JSON body (not 204) so the client can always parse the response
    return NextResponse.json({ message: 'Deleted from OneDrive' })
  } catch (err: any) {
    console.error('[DELETE /api/files] Graph error:', err.message)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export const dynamic = 'force-dynamic'

