'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import { useSession, signIn } from 'next-auth/react'
import Sidebar from '@/components/Sidebar'
import FileContextMenu from '@/components/filemanager/FileContextMenu'
import RenameModal from '@/components/filemanager/RenameModal'
import DeleteModal from '@/components/filemanager/DeleteModal'
import MoveModal from '@/components/filemanager/MoveModal'
import NewFolderModal from '@/components/filemanager/NewFolderModal'
import { FileItem, ContextMenuState, ModalState, SortField, SortOrder, ViewMode, formatBytes, getFileIcon } from '@/lib/fileManagerTypes'

export default function FilesPage() {
  const { data: session, status } = useSession()
  const [files, setFiles] = useState<FileItem[]>([])
  const [currentPath, setCurrentPath] = useState('/')
  const [loading, setLoading] = useState(false)
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [sortField, setSortField] = useState<SortField>('name')
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [contextMenu, setContextMenu] = useState<ContextMenuState>({ visible: false, x: 0, y: 0, item: null })
  const [modal, setModal] = useState<ModalState>(null)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3500)
  }

  // ── Fetch OneDrive files ──────────────────────────────────────────────────
  const fetchFiles = useCallback(async (path: string) => {
    setLoading(true)
    setSearch('')
    setSelected(new Set())
    try {
      const res = await fetch(`/api/files?path=${encodeURIComponent(path)}`)
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to load files')
      setFiles(json.data)
    } catch (err: any) {
      showToast(err.message, 'error')
    } finally {
      setLoading(false)
    }
  }, [])

  // Load root on mount (once session is ready)
  useEffect(() => {
    if (status === 'authenticated') {
      fetchFiles('/')
    }
  }, [status, fetchFiles])

  // ── Sort + filter ─────────────────────────────────────────────────────────
  const displayed = files
    .filter(f => f.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1
      let cmp = 0
      if (sortField === 'name') cmp = a.name.localeCompare(b.name)
      else if (sortField === 'size') cmp = (a.size || 0) - (b.size || 0)
      else if (sortField === 'modifiedAt') cmp = (a.modifiedAt || '').localeCompare(b.modifiedAt || '')
      else if (sortField === 'type') cmp = (a.extension || '').localeCompare(b.extension || '')
      return sortOrder === 'asc' ? cmp : -cmp
    })

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortOrder(o => o === 'asc' ? 'desc' : 'asc')
    else { setSortField(field); setSortOrder('asc') }
  }

  // ── Navigate into a folder ────────────────────────────────────────────────
  const handleOpenFolder = (item: FileItem) => {
    if (item.type !== 'folder') return
    setCurrentPath(item.path)
    fetchFiles(item.path)
  }

  // ── Breadcrumb nav ────────────────────────────────────────────────────────
  const breadcrumbs = currentPath === '/'
    ? [{ label: 'My OneDrive', path: '/' }]
    : [
        { label: 'My OneDrive', path: '/' },
        ...currentPath.split('/').filter(Boolean).map((seg, i, arr) => ({
          label: seg,
          path: '/' + arr.slice(0, i + 1).join('/'),
        })),
      ]

  const handleContextMenu = (e: React.MouseEvent, item: FileItem) => {
    e.preventDefault()
    e.stopPropagation()
    setContextMenu({ visible: true, x: e.clientX, y: e.clientY, item })
  }

  const handleSelect = (e: React.MouseEvent, id: string) => {
    if (e.ctrlKey || e.metaKey) {
      setSelected(prev => {
        const next = new Set(prev)
        next.has(id) ? next.delete(id) : next.add(id)
        return next
      })
    } else {
      setSelected(new Set([id]))
    }
  }

  // ── Rename (calls OneDrive API) ───────────────────────────────────────────
  const handleRename = useCallback(async (item: FileItem, newName: string) => {
    try {
      const res = await fetch('/api/files', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'rename', id: item.id, newName }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      // Update local state optimistically
      setFiles(prev => prev.map(f =>
        f.id === item.id ? { ...f, name: newName } : f
      ))
      setModal(null)
      showToast(`Renamed to "${newName}"`)
    } catch (err: any) {
      showToast(err.message, 'error')
    }
  }, [])

  // ── Delete (calls OneDrive API) ───────────────────────────────────────────
  const handleDelete = useCallback(async (item: FileItem) => {
    try {
      const res = await fetch(`/api/files?id=${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Delete failed')
      setFiles(prev => prev.filter(f => f.id !== item.id))
      setSelected(prev => { const n = new Set(prev); n.delete(item.id); return n })
      setModal(null)
      showToast(`"${item.name}" deleted`)
    } catch (err: any) {
      showToast(err.message, 'error')
    }
  }, [])

  // ── Delete selected (calls OneDrive API for each) ─────────────────────────
  const handleDeleteSelected = async () => {
    const toDelete = files.filter(f => selected.has(f.id))
    let failed = 0
    for (const item of toDelete) {
      try {
        const res = await fetch(`/api/files?id=${encodeURIComponent(item.id)}`, { method: 'DELETE' })
        if (!res.ok && res.status !== 204) failed++
      } catch { failed++ }
    }
    setFiles(prev => prev.filter(f => !selected.has(f.id)))
    setSelected(new Set())
    showToast(
      failed > 0
        ? `${toDelete.length - failed} deleted, ${failed} failed`
        : `${toDelete.length} item${toDelete.length > 1 ? 's' : ''} deleted`,
      failed > 0 ? 'error' : 'success'
    )
  }

  // ── Move (calls OneDrive API) ─────────────────────────────────────────────
  const handleMove = useCallback(async (item: FileItem, destinationPath: string) => {
    try {
      const res = await fetch('/api/files', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'move', id: item.id, destination: destinationPath }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      // Remove from current view (it's moved away)
      setFiles(prev => prev.filter(f => f.id !== item.id))
      setModal(null)
      showToast(`"${item.name}" moved in OneDrive`)
    } catch (err: any) {
      showToast(err.message, 'error')
    }
  }, [])

  // ── New folder (calls OneDrive API) ──────────────────────────────────────
  const handleNewFolder = useCallback(async (name: string) => {
    try {
      const res = await fetch('/api/files', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'createFolder', path: currentPath, name }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      setModal(null)
      showToast(`Folder "${name}" created in OneDrive`)
      // Refresh listing
      fetchFiles(currentPath)
    } catch (err: any) {
      showToast(err.message, 'error')
    }
  }, [currentPath, fetchFiles])

  const handleDownload = (item: FileItem) => {
    showToast(`Download via OneDrive web for "${item.name}"`)
  }

  const formatDate = (iso?: string) => {
    if (!iso) return '—'
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  }

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return <span className="text-gray-600 ml-1">↕</span>
    return <span className="text-blue-400 ml-1">{sortOrder === 'asc' ? '↑' : '↓'}</span>
  }

  // ── Auth guard ────────────────────────────────────────────────────────────
  if (status === 'loading') {
    return (
      <div className="flex min-h-screen bg-gray-950 items-center justify-center">
        <p className="text-gray-400 text-sm animate-pulse">Loading session…</p>
      </div>
    )
  }

  if (status === 'unauthenticated') {
    return (
      <div className="flex min-h-screen bg-gray-950 items-center justify-center">
        <div className="text-center">
          <div className="text-5xl mb-4">☁️</div>
          <p className="text-white font-semibold text-lg mb-2">Sign in to access your OneDrive</p>
          <p className="text-gray-500 text-sm mb-6">Your files will appear once you connect your Microsoft account.</p>
          <button
            onClick={() => signIn('microsoft-entra-id')}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-medium transition"
          >
            Sign in with Microsoft
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-gray-950">
      <Sidebar />

      <div className="ml-64 flex-1 flex flex-col">
        {/* Top toolbar */}
        <div className="sticky top-0 z-10 bg-gray-950/95 backdrop-blur-sm border-b border-gray-800 px-6 py-3">
          <div className="flex items-center gap-3">
            {/* Search */}
            <div className="relative flex-1 max-w-xs">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">🔍</span>
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search files…"
                className="w-full bg-gray-900 border border-gray-800 rounded-lg pl-9 pr-4 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition"
              />
            </div>

            <div className="flex-1" />

            {/* Bulk delete */}
            {selected.size > 0 && (
              <button
                onClick={handleDeleteSelected}
                className="flex items-center gap-1.5 bg-red-600/20 border border-red-500/30 text-red-400 px-3 py-2 rounded-lg text-sm hover:bg-red-600/30 transition"
              >
                🗑️ Delete {selected.size} selected
              </button>
            )}

            {/* Refresh */}
            <button
              onClick={() => fetchFiles(currentPath)}
              disabled={loading}
              className="flex items-center gap-1.5 bg-gray-800 border border-gray-700 text-gray-300 px-3 py-2 rounded-lg text-sm hover:bg-gray-750 transition disabled:opacity-50"
            >
              {loading ? '⏳' : '🔄'} Refresh
            </button>

            {/* New folder */}
            <button
              onClick={() => setModal({ type: 'newFolder', parentPath: currentPath })}
              className="flex items-center gap-1.5 bg-gray-800 border border-gray-700 text-gray-300 px-3 py-2 rounded-lg text-sm hover:bg-gray-750 transition"
            >
              📁 New Folder
            </button>

            {/* View toggle */}
            <div className="flex bg-gray-900 border border-gray-800 rounded-lg overflow-hidden">
              <button
                onClick={() => setViewMode('grid')}
                className={`px-3 py-2 text-sm transition ${viewMode === 'grid' ? 'bg-gray-700 text-white' : 'text-gray-500 hover:text-gray-300'}`}
                title="Grid view"
              >⊞</button>
              <button
                onClick={() => setViewMode('list')}
                className={`px-3 py-2 text-sm transition ${viewMode === 'list' ? 'bg-gray-700 text-white' : 'text-gray-500 hover:text-gray-300'}`}
                title="List view"
              >☰</button>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div
          ref={containerRef}
          className="flex-1 p-6"
          onClick={() => setSelected(new Set())}
        >
          {/* Breadcrumb */}
          <div className="flex items-center gap-1.5 mb-5 text-sm flex-wrap">
            {breadcrumbs.map((crumb, i) => (
              <span key={crumb.path} className="flex items-center gap-1.5">
                {i > 0 && <span className="text-gray-600">/</span>}
                <button
                  onClick={() => { setCurrentPath(crumb.path); fetchFiles(crumb.path) }}
                  className={i === breadcrumbs.length - 1
                    ? 'text-white font-medium'
                    : 'text-gray-500 hover:text-gray-300 transition'}
                >
                  {crumb.label}
                </button>
              </span>
            ))}
            <span className="ml-2 text-xs text-gray-600">({displayed.length} items)</span>
          </div>

          {/* Loading spinner */}
          {loading && (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="text-5xl mb-4 animate-bounce">☁️</div>
              <p className="text-gray-400 font-medium">Loading from OneDrive…</p>
            </div>
          )}

          {/* Empty state */}
          {!loading && displayed.length === 0 && (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="text-5xl mb-4">📂</div>
              <p className="text-gray-400 font-medium">No files found</p>
              <p className="text-gray-600 text-sm mt-1">
                {search ? `No results for "${search}"` : 'This folder is empty'}
              </p>
            </div>
          )}

          {/* GRID VIEW */}
          {!loading && viewMode === 'grid' && displayed.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
              {displayed.map(item => (
                <div
                  key={item.id}
                  onClick={e => { e.stopPropagation(); handleSelect(e, item.id) }}
                  onDoubleClick={() => item.type === 'folder' && handleOpenFolder(item)}
                  onContextMenu={e => handleContextMenu(e, item)}
                  className={`group relative flex flex-col items-center gap-2 p-4 rounded-xl border cursor-pointer transition select-none ${
                    selected.has(item.id)
                      ? 'bg-blue-600/15 border-blue-500/50'
                      : 'bg-gray-900 border-gray-800 hover:border-gray-600 hover:bg-gray-850'
                  }`}
                >
                  <button
                    onClick={e => { e.stopPropagation(); handleContextMenu(e, item) }}
                    className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-gray-800 border border-gray-700 text-gray-400 hover:text-white opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-xs"
                    title="More options"
                  >⋮</button>

                  <div className="text-4xl mt-1">{getFileIcon(item)}</div>
                  <p className="text-xs text-gray-200 text-center font-medium leading-tight line-clamp-2 w-full">
                    {item.name}
                  </p>
                  <p className="text-xs text-gray-600 text-center">
                    {item.type === 'folder' ? 'Folder' : formatBytes(item.size || 0)}
                  </p>

                  {selected.has(item.id) && (
                    <div className="absolute top-2 left-2 w-5 h-5 bg-blue-600 rounded-full flex items-center justify-center">
                      <span className="text-white text-xs">✓</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* LIST VIEW */}
          {!loading && viewMode === 'list' && displayed.length > 0 && (
            <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
              <div className="grid grid-cols-12 gap-4 px-4 py-3 border-b border-gray-800 text-xs text-gray-500 font-medium">
                <div className="col-span-1" />
                <button className="col-span-5 flex items-center text-left hover:text-gray-300 transition" onClick={() => toggleSort('name')}>
                  Name <SortIcon field="name" />
                </button>
                <button className="col-span-2 flex items-center hover:text-gray-300 transition" onClick={() => toggleSort('modifiedAt')}>
                  Modified <SortIcon field="modifiedAt" />
                </button>
                <button className="col-span-2 flex items-center hover:text-gray-300 transition" onClick={() => toggleSort('type')}>
                  Type <SortIcon field="type" />
                </button>
                <button className="col-span-1 flex items-center hover:text-gray-300 transition" onClick={() => toggleSort('size')}>
                  Size <SortIcon field="size" />
                </button>
                <div className="col-span-1" />
              </div>

              {displayed.map((item, idx) => (
                <div
                  key={item.id}
                  onClick={e => { e.stopPropagation(); handleSelect(e, item.id) }}
                  onDoubleClick={() => item.type === 'folder' && handleOpenFolder(item)}
                  onContextMenu={e => handleContextMenu(e, item)}
                  className={`group grid grid-cols-12 gap-4 px-4 py-3 items-center cursor-pointer transition select-none ${
                    idx !== displayed.length - 1 ? 'border-b border-gray-800/60' : ''
                  } ${
                    selected.has(item.id) ? 'bg-blue-600/10' : 'hover:bg-gray-800/50'
                  }`}
                >
                  <div className="col-span-1 flex items-center justify-center">
                    {selected.has(item.id)
                      ? <div className="w-5 h-5 bg-blue-600 rounded-full flex items-center justify-center"><span className="text-white text-xs">✓</span></div>
                      : <span className="text-xl group-hover:scale-110 transition-transform">{getFileIcon(item)}</span>
                    }
                  </div>
                  <div className="col-span-5">
                    <p className="text-sm text-gray-100 font-medium truncate">{item.name}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-xs text-gray-500">{formatDate(item.modifiedAt)}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-xs text-gray-500 capitalize">
                      {item.type === 'folder' ? 'Folder' : (item.extension?.toUpperCase() || 'File')}
                    </p>
                  </div>
                  <div className="col-span-1">
                    <p className="text-xs text-gray-500">{item.type === 'folder' ? '—' : formatBytes(item.size || 0)}</p>
                  </div>
                  <div className="col-span-1 flex justify-end">
                    <button
                      onClick={e => { e.stopPropagation(); handleContextMenu(e, item) }}
                      className="w-7 h-7 rounded-lg bg-gray-800 border border-gray-700 text-gray-400 hover:text-white opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-sm"
                      title="More options"
                    >⋮</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Context Menu */}
      <FileContextMenu
        state={contextMenu}
        onClose={() => setContextMenu(s => ({ ...s, visible: false }))}
        onRename={item => { setContextMenu(s => ({ ...s, visible: false })); setModal({ type: 'rename', item }) }}
        onMove={item => { setContextMenu(s => ({ ...s, visible: false })); setModal({ type: 'move', item }) }}
        onDelete={item => { setContextMenu(s => ({ ...s, visible: false })); setModal({ type: 'delete', item }) }}
        onDownload={handleDownload}
      />

      {/* Modals */}
      {modal?.type === 'rename' && (
        <RenameModal item={modal.item} onConfirm={handleRename} onClose={() => setModal(null)} />
      )}
      {modal?.type === 'delete' && (
        <DeleteModal item={modal.item} onConfirm={handleDelete} onClose={() => setModal(null)} />
      )}
      {modal?.type === 'move' && (
        <MoveModal item={modal.item} allItems={files} onConfirm={handleMove} onClose={() => setModal(null)} />
      )}
      {modal?.type === 'newFolder' && (
        <NewFolderModal onConfirm={handleNewFolder} onClose={() => setModal(null)} />
      )}

      {/* Toast */}
      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-2xl text-sm font-medium border transition-all ${
          toast.type === 'success'
            ? 'bg-gray-900 border-gray-700 text-white'
            : 'bg-red-900/80 border-red-700 text-red-200'
        }`}>
          <span>{toast.type === 'success' ? '✅' : '❌'}</span>
          {toast.message}
        </div>
      )}
    </div>
  )
}
