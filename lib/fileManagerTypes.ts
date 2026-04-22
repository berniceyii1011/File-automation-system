export type FileItem = {
  id: string
  name: string
  type: 'file' | 'folder'
  size?: number
  extension?: string
  modifiedAt?: string
  path: string
  parentPath?: string
}

export type SortField = 'name' | 'size' | 'modifiedAt' | 'type'
export type SortOrder = 'asc' | 'desc'
export type ViewMode = 'grid' | 'list'

export type ContextMenuState = {
  visible: boolean
  x: number
  y: number
  item: FileItem | null
}

export type ModalState =
  | { type: 'rename'; item: FileItem }
  | { type: 'move'; item: FileItem }
  | { type: 'delete'; item: FileItem }
  | { type: 'newFolder'; parentPath: string }
  | null

export function formatBytes(bytes: number): string {
  if (!bytes) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`
}

export function getFileIcon(item: FileItem): string {
  if (item.type === 'folder') return '📁'
  const ext = item.extension?.toLowerCase() || item.name.split('.').pop()?.toLowerCase() || ''
  const iconMap: Record<string, string> = {
    pdf: '📄', doc: '📝', docx: '📝', xls: '📊', xlsx: '📊',
    ppt: '📑', pptx: '📑', txt: '📃', md: '📃',
    jpg: '🖼️', jpeg: '🖼️', png: '🖼️', gif: '🖼️', svg: '🖼️', webp: '🖼️',
    mp4: '🎬', mov: '🎬', avi: '🎬', mkv: '🎬',
    mp3: '🎵', wav: '🎵', flac: '🎵',
    zip: '🗜️', rar: '🗜️', tar: '🗜️', gz: '🗜️',
    js: '⚙️', ts: '⚙️', jsx: '⚙️', tsx: '⚙️', py: '⚙️', json: '⚙️',
    html: '🌐', css: '🎨',
  }
  return iconMap[ext] || '📎'
}
