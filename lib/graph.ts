const GRAPH_BASE = 'https://graph.microsoft.com/v1.0'

// ── List children of a OneDrive folder ─────────────────────────────────────
// folderPath: '/' for root, or '/Documents' for a subfolder
export async function listOneDriveFolder(accessToken: string, folderPath: string) {
  const endpoint =
    folderPath === '/' || folderPath === ''
      ? `${GRAPH_BASE}/me/drive/root/children`
      : `${GRAPH_BASE}/me/drive/root:${folderPath}:/children`

  const res = await fetch(`${endpoint}?$select=id,name,size,lastModifiedDateTime,folder,file,parentReference`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })

  if (!res.ok) {
    const err = await res.json()
    throw new Error(err.error?.message || `Graph API error ${res.status}`)
  }

  const data = await res.json()
  // Map Graph DriveItem → our FileItem shape
  return (data.value as any[]).map((item) => ({
    id: item.id,
    name: item.name,
    type: item.folder ? 'folder' : 'file',
    size: item.size ?? 0,
    modifiedAt: item.lastModifiedDateTime,
    extension: item.file ? item.name.split('.').pop()?.toLowerCase() : undefined,
    path: item.parentReference?.path
      ? item.parentReference.path.replace('/drive/root:', '') + '/' + item.name
      : '/' + item.name,
  }))
}

// ── Create a new folder ─────────────────────────────────────────────────────
export async function createOneDriveFolder(accessToken: string, parentPath: string, folderName: string) {
  const endpoint =
    parentPath === '/' || parentPath === ''
      ? `${GRAPH_BASE}/me/drive/root/children`
      : `${GRAPH_BASE}/me/drive/root:${parentPath}:/children`

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: folderName,
      folder: {},
      '@microsoft.graph.conflictBehavior': 'fail',
    }),
  })

  if (!res.ok) {
    const err = await res.json()
    throw new Error(err.error?.message || `Graph API error ${res.status}`)
  }
  return res.json()
}

// ── Rename a file or folder (by item ID) ────────────────────────────────────
export async function renameOneDriveItem(accessToken: string, itemId: string, newName: string) {
  const res = await fetch(`${GRAPH_BASE}/me/drive/items/${itemId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name: newName }),
  })

  if (!res.ok) {
    const err = await res.json()
    throw new Error(err.error?.message || `Graph API error ${res.status}`)
  }
  return res.json()
}

// ── Move a file or folder to a destination folder (by item IDs) ─────────────
export async function moveOneDriveItem(
  accessToken: string,
  itemId: string,
  destinationFolderId: string
) {
  const res = await fetch(`${GRAPH_BASE}/me/drive/items/${itemId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      parentReference: { id: destinationFolderId },
    }),
  })

  if (!res.ok) {
    const err = await res.json()
    throw new Error(err.error?.message || `Graph API error ${res.status}`)
  }
  return res.json()
}

// ── Delete a file or folder (by item ID) ────────────────────────────────────
export async function deleteOneDriveItem(accessToken: string, itemId: string) {
  const res = await fetch(`${GRAPH_BASE}/me/drive/items/${itemId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  })

  // 204 No Content = success
  if (res.status === 204) return

  // Parse error for a useful message
  let message = `Graph API error ${res.status}`
  try {
    const body = await res.json()
    message = body?.error?.message || body?.error?.code || message
  } catch {}
  throw new Error(message)
}

// ── Get the item ID of a folder by path (needed for move destination) ────────
export async function getOneDriveItemId(accessToken: string, path: string): Promise<string> {
  const endpoint =
    path === '/' || path === ''
      ? `${GRAPH_BASE}/me/drive/root`
      : `${GRAPH_BASE}/me/drive/root:${path}`

  const res = await fetch(`${endpoint}?$select=id`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })

  if (!res.ok) {
    const err = await res.json()
    throw new Error(err.error?.message || `Graph API error ${res.status}`)
  }
  const data = await res.json()
  return data.id
}
