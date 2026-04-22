'use client'

import { useState } from 'react'
import { FileItem, getFileIcon } from '@/lib/fileManagerTypes'

interface MoveModalProps {
  item: FileItem
  allItems: FileItem[]
  onConfirm: (item: FileItem, destinationPath: string) => void
  onClose: () => void
}

export default function MoveModal({ item, allItems, onConfirm, onClose }: MoveModalProps) {
  const [selected, setSelected] = useState<string>('/')

  // Only show folders and not the item being moved
  const folders = [
    { id: 'root', name: '/ (Root)', path: '/' },
    ...allItems
      .filter(f => f.type === 'folder' && f.id !== item.id && f.path !== item.path)
      .map(f => ({ id: f.id, name: f.name, path: f.path }))
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-gray-900 border border-gray-700 rounded-2xl p-6 w-full max-w-md shadow-2xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 bg-purple-600/20 rounded-lg flex items-center justify-center">
            <span className="text-purple-400 text-lg">📂</span>
          </div>
          <div>
            <h2 className="text-white font-semibold text-base">Move to</h2>
            <p className="text-gray-500 text-xs">Choose a destination folder</p>
          </div>
        </div>

        {/* Item being moved */}
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-3 mb-4 flex items-center gap-3">
          <span className="text-xl">{getFileIcon(item)}</span>
          <p className="text-white text-sm font-medium truncate">{item.name}</p>
        </div>

        {/* Folder picker */}
        <div className="space-y-1 max-h-52 overflow-y-auto mb-5 pr-1 scrollbar-thin">
          {folders.map(folder => (
            <button
              key={folder.id}
              onClick={() => setSelected(folder.path)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition text-left ${
                selected === folder.path
                  ? 'bg-blue-600/20 border border-blue-500/50 text-blue-300'
                  : 'bg-gray-800 border border-gray-700 text-gray-300 hover:bg-gray-750'
              }`}
            >
              <span className="text-base">{folder.id === 'root' ? '🏠' : '📁'}</span>
              <div>
                <p className="font-medium">{folder.name}</p>
                {folder.id !== 'root' && (
                  <p className="text-xs text-gray-500">{folder.path}</p>
                )}
              </div>
              {selected === folder.path && (
                <span className="ml-auto text-blue-400">✓</span>
              )}
            </button>
          ))}
        </div>

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 bg-gray-800 border border-gray-700 text-gray-300 py-2.5 rounded-lg text-sm hover:bg-gray-750 transition"
          >
            Cancel
          </button>
          <button
            onClick={() => onConfirm(item, selected)}
            disabled={selected === item.parentPath}
            className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white py-2.5 rounded-lg text-sm font-medium transition"
          >
            Move here
          </button>
        </div>
      </div>
    </div>
  )
}
