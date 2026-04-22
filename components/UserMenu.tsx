'use client'

import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { signOut } from 'next-auth/react'

interface UserMenuProps {
  userName?: string
  userEmail?: string
  userAvatar?: string
}

export default function UserMenu({ userName = 'User', userEmail = '', userAvatar }: UserMenuProps) {
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const userInitial = userName.charAt(0).toUpperCase()

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 focus:outline-none"
      >
        {userAvatar ? (
          <img src={userAvatar} alt={userName} className="w-8 h-8 rounded-full object-cover border border-gray-700" />
        ) : (
          <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-sm font-medium">
            {userInitial}
          </div>
        )}
        <svg className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-64 bg-gray-900 border border-gray-800 rounded-xl shadow-lg overflow-hidden z-50">
          <div className="p-4 border-b border-gray-800">
            <p className="text-white text-sm font-medium">{userName}</p>
            <p className="text-gray-500 text-xs mt-1">{userEmail}</p>
          </div>
          <div className="py-2">
            <Link
              href="/profile"
              className="flex items-center gap-3 px-4 py-2 text-sm text-gray-300 hover:bg-gray-800 transition"
              onClick={() => setIsOpen(false)}
            >
              <span>👤</span> Profile
            </Link>
            <Link
              href="/setting"
              className="flex items-center gap-3 px-4 py-2 text-sm text-gray-300 hover:bg-gray-800 transition"
              onClick={() => setIsOpen(false)}
            >
              <span>⚙️</span> Settings
            </Link>
            <div className="border-t border-gray-800 my-1" />
            <button
              onClick={() => { setIsOpen(false); signOut({ callbackUrl: '/login' }) }}
              className="w-full flex items-center gap-3 px-4 py-2 text-sm text-red-500 hover:bg-gray-800 transition"
            >
              <span>🚪</span> Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
