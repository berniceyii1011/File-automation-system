'use client'

import { useState, useEffect, useRef } from 'react'
import { FileItem } from '@/lib/fileManagerTypes'

interface RenameModalProps {
  item: FileItem
  onConfirm: (item: FileItem, newName: string) => void
  onClose: () => void
}

export default function RenameModal({ item, onConfirm, onClose }: RenameModalProps) {
  const [name, setName] = useState(item.name)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
    // Select filename without extension
    const dotIndex = item.name.lastIndexOf('.')
    if (item.type === 'file' && dotIndex > 0) {
      inputRef.current?.setSelectionRange(0, dotIndex)
    } else {
      inputRef.current?.select()
    }
  }, [item])

  const handleConfirm = () => {
    const trimmed = name.trim()
    if (trimmed && trimmed !== item.name) onConfirm(item, trimmed)
    else onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-gray-900 border border-gray-700 rounded-2xl p-6 w-full max-w-md shadow-2xl">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-9 h-9 bg-blue-600/20 rounded-lg flex items-center justify-center">
            <span className="text-blue-400 text-lg">✏️</span>
          </div>
          <div>
            <h2 className="text-white font-semibold text-base">Rename</h2>
            <p className="text-gray-500 text-xs">Enter a new name for this {item.type}</p>
          </div>
        </div>

        <input
          ref={inputRef}
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleConfirm()
            if (e.key === 'Escape') onClose()
          }}
          className="w-full bg-gray-800 border border-gray-600 focus:border-blue-500 rounded-lg px-4 py-3 text-white text-sm outline-none transition mb-5"
          placeholder="File name"
        />

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 bg-gray-800 border border-gray-700 text-gray-300 py-2.5 rounded-lg text-sm hover:bg-gray-750 transition"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={!name.trim() || name.trim() === item.name}
            className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white py-2.5 rounded-lg text-sm font-medium transition"
          >
            Rename
          </button>
        </div>
      </div>
    </div>
  )
}
