'use client'

import { FileItem, getFileIcon } from '@/lib/fileManagerTypes'

interface DeleteModalProps {
  item: FileItem
  onConfirm: (item: FileItem) => void
  onClose: () => void
}

export default function DeleteModal({ item, onConfirm, onClose }: DeleteModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-gray-900 border border-gray-700 rounded-2xl p-6 w-full max-w-md shadow-2xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 bg-red-600/20 rounded-lg flex items-center justify-center">
            <span className="text-red-400 text-lg">🗑️</span>
          </div>
          <div>
            <h2 className="text-white font-semibold text-base">Delete {item.type}</h2>
            <p className="text-gray-500 text-xs">This action cannot be undone</p>
          </div>
        </div>

        <div className="bg-gray-800 border border-gray-700 rounded-xl p-4 mb-5 flex items-center gap-3">
          <span className="text-2xl">{getFileIcon(item)}</span>
          <div>
            <p className="text-white text-sm font-medium">{item.name}</p>
            <p className="text-gray-500 text-xs">{item.path}</p>
          </div>
        </div>

        <p className="text-gray-400 text-sm mb-5">
          Are you sure you want to delete{' '}
          <span className="text-white font-medium">{item.name}</span>?
          {item.type === 'folder' && (
            <span className="text-red-400"> All files inside will also be deleted.</span>
          )}
        </p>

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 bg-gray-800 border border-gray-700 text-gray-300 py-2.5 rounded-lg text-sm hover:bg-gray-750 transition"
          >
            Cancel
          </button>
          <button
            onClick={() => onConfirm(item)}
            className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2.5 rounded-lg text-sm font-medium transition"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  )
}
