'use client'

import { useEffect, useRef } from 'react'
import { FileItem, ContextMenuState } from '@/lib/fileManagerTypes'

interface ContextMenuProps {
  state: ContextMenuState
  onClose: () => void
  onRename: (item: FileItem) => void
  onMove: (item: FileItem) => void
  onDelete: (item: FileItem) => void
  onDownload?: (item: FileItem) => void
}

export default function FileContextMenu({
  state, onClose, onRename, onMove, onDelete, onDownload
}: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleKey)
    }
  }, [onClose])

  if (!state.visible || !state.item) return null

  // Clamp position to viewport
  const x = Math.min(state.x, (typeof window !== 'undefined' ? window.innerWidth : 1200) - 180)
  const y = Math.min(state.y, (typeof window !== 'undefined' ? window.innerHeight : 800) - 220)

  const item = state.item

  const menuItems = [
    {
      icon: '✏️', label: 'Rename', action: () => { onRename(item); onClose() },
      className: 'text-gray-200',
    },
    {
      icon: '📂', label: 'Move to', action: () => { onMove(item); onClose() },
      className: 'text-gray-200',
    },
    ...(item.type === 'file' ? [{
      icon: '⬇️', label: 'Download', action: () => { onDownload?.(item); onClose() },
      className: 'text-gray-200',
    }] : []),
    { separator: true },
    {
      icon: '🗑️', label: 'Delete', action: () => { onDelete(item); onClose() },
      className: 'text-red-400',
    },
  ]

  return (
    <div
      ref={ref}
      className="fixed z-50 w-44 bg-gray-800 border border-gray-700 rounded-xl shadow-2xl py-1 overflow-hidden"
      style={{ left: x, top: y }}
    >
      {/* Header */}
      <div className="px-3 py-2 border-b border-gray-700">
        <p className="text-xs text-gray-400 truncate font-medium">{item.name}</p>
      </div>

      {menuItems.map((menuItem, i) => {
        if ('separator' in menuItem && menuItem.separator) {
          return <div key={i} className="my-1 border-t border-gray-700" />
        }
        return (
          <button
            key={i}
            onClick={menuItem.action}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-gray-700 transition-colors text-left ${menuItem.className}`}
          >
            <span className="text-base">{menuItem.icon}</span>
            <span>{menuItem.label}</span>
          </button>
        )
      })}
    </div>
  )
}
