'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'

const navItems = [
  { name: 'Dashboard', href: '/dashboard', icon: '📊' },
  { name: 'Files', href: '/files', icon: '🗂️' },
  { name: 'Scan', href: '/scan', icon: '🔍' },
  { name: 'Rules', href: '/rules', icon: '⚙️' },
  { name: 'Reports', href: '/report', icon: '📄' },
]

export default function Sidebar() {
  const pathname = usePathname()
  const { data: session } = useSession()
  const [storage, setStorage] = useState<{ used: number; total: number } | null>(null)

  useEffect(() => {
    if (!session?.accessToken) return
    fetch('https://graph.microsoft.com/v1.0/me/drive', {
      headers: { Authorization: `Bearer ${session.accessToken}` },
    })
      .then(r => r.json())
      .then(data => {
        if (data.quota) {
          setStorage({ used: data.quota.used, total: data.quota.total })
        }
      })
      .catch(() => {})
  }, [session])

  const formatGB = (bytes: number) => (bytes / 1024 / 1024 / 1024).toFixed(1)
  const pct = storage ? Math.round((storage.used / storage.total) * 100) : null

  return (
    <div className="w-64 bg-gray-900 border-r border-gray-800 fixed left-0 top-0 h-full p-6 flex flex-col">
      <div className="mb-8">
        <h2 className="text-lg font-bold text-white">File Organizer</h2>
        <p className="text-xs text-gray-600 mt-1">OneDrive Management</p>
      </div>

      <nav className="space-y-1 flex-1">
        {navItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + '/')
          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex items-center gap-3 px-4 py-2.5 rounded-lg transition ${
                isActive
                  ? 'bg-blue-600/15 border border-blue-500/30 text-blue-400'
                  : 'text-gray-500 hover:text-gray-300 hover:bg-gray-800/50 border border-transparent'
              }`}
            >
              <span className="text-lg">{item.icon}</span>
              <span className="text-sm font-medium">{item.name}</span>
              {isActive && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-blue-400" />}
            </Link>
          )
        })}
      </nav>

      {/* Real OneDrive storage */}
      <div className="mt-4 bg-gray-800/50 border border-gray-700 rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs text-gray-400 font-medium">Storage</p>
          {storage ? (
            <p className="text-xs text-gray-500">{formatGB(storage.used)} / {formatGB(storage.total)} GB</p>
          ) : (
            <p className="text-xs text-gray-600">—</p>
          )}
        </div>
        <div className="w-full h-1.5 bg-gray-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-500 rounded-full transition-all"
            style={{ width: pct !== null ? `${pct}%` : '0%' }}
          />
        </div>
        <p className="text-xs text-gray-600 mt-2">{pct !== null ? `${pct}% used` : 'Loading...'}</p>
      </div>
    </div>
  )
}
