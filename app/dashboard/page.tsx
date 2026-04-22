'use client'

import { useEffect, useState } from 'react'
import { useSession, signIn } from 'next-auth/react'
import Link from 'next/link'
import Sidebar from '@/components/Sidebar'
import UserMenu from '@/components/UserMenu'

interface DriveStats {
  totalFiles: number
  totalFolders: number
  storageUsed: number
  storageTotal: number
  recentFiles: { name: string; modifiedAt: string; type: string }[]
}

function StatCard({ title, value, icon, color }: { title: string; value: string | number; icon: string; color: string }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 hover:border-gray-700 transition">
      <div className="mb-3"><span className="text-2xl">{icon}</span></div>
      <p className="text-3xl font-bold" style={{ color }}>{value}</p>
      <p className="text-sm text-gray-500 mt-2">{title}</p>
    </div>
  )
}

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(0)} MB`
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`
}

export default function DashboardPage() {
  const { data: session, status } = useSession()
  const [stats, setStats] = useState<DriveStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!session?.accessToken) return

    const token = session.accessToken

    async function load() {
      setLoading(true)
      try {
        // Fetch drive quota + recent items in parallel
        const [driveRes, recentRes] = await Promise.all([
          fetch('https://graph.microsoft.com/v1.0/me/drive', {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch('https://graph.microsoft.com/v1.0/me/drive/recent?$top=5&$select=name,lastModifiedDateTime,folder,file', {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ])

        const driveData = await driveRes.json()
        const recentData = await recentRes.json()

        // Count root children for total files/folders
        const rootRes = await fetch(
          'https://graph.microsoft.com/v1.0/me/drive/root/children?$select=id,folder,file&$top=999',
          { headers: { Authorization: `Bearer ${token}` } }
        )
        const rootData = await rootRes.json()
        const items: any[] = rootData.value || []

        setStats({
          totalFiles: items.filter((i: any) => i.file).length,
          totalFolders: items.filter((i: any) => i.folder).length,
          storageUsed: driveData.quota?.used ?? 0,
          storageTotal: driveData.quota?.total ?? 0,
          recentFiles: (recentData.value || []).map((i: any) => ({
            name: i.name,
            modifiedAt: i.lastModifiedDateTime,
            type: i.folder ? 'folder' : 'file',
          })),
        })
      } catch {
        // silently fail — stats stay null
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [session])

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen bg-gray-950 items-center justify-center">
        <p className="text-gray-500 animate-pulse">Loading...</p>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="flex min-h-screen bg-gray-950 items-center justify-center">
        <div className="text-center">
          <div className="text-5xl mb-4">☁️</div>
          <p className="text-white font-semibold text-lg mb-2">Sign in to continue</p>
          <p className="text-gray-500 text-sm mb-6">Connect your Microsoft account to get started</p>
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

  const userName = session.user?.name || 'User'
  const userEmail = session.user?.email || ''
  const storagePct = stats ? Math.round((stats.storageUsed / stats.storageTotal) * 100) : 0

  return (
    <div className="flex min-h-screen bg-gray-950">
      <Sidebar />
      <div className="ml-64 flex-1">
        <div className="sticky top-0 z-10 bg-gray-950/95 backdrop-blur-sm border-b border-gray-800 px-8 py-4 flex justify-end items-center">
          <UserMenu userName={userName} userEmail={userEmail} />
        </div>

        <div className="p-8">
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-white">Dashboard</h1>
            <p className="text-gray-500 text-sm mt-1">Welcome back, {userName.split(' ')[0]}</p>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-gray-900 border border-gray-800 rounded-xl p-5 animate-pulse">
                  <div className="w-8 h-8 bg-gray-800 rounded mb-3" />
                  <div className="w-16 h-8 bg-gray-800 rounded mb-2" />
                  <div className="w-24 h-3 bg-gray-800 rounded" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
              <StatCard title="Files in Root" value={stats?.totalFiles ?? '—'} icon="📄" color="#f1f5f9" />
              <StatCard title="Folders in Root" value={stats?.totalFolders ?? '—'} icon="📁" color="#3b82f6" />
              <StatCard title="Storage Used" value={stats ? formatBytes(stats.storageUsed) : '—'} icon="💾" color="#a855f7" />
              <StatCard title="Storage Total" value={stats ? formatBytes(stats.storageTotal) : '—'} icon="☁️" color="#22c55e" />
            </div>
          )}

          {/* Storage bar */}
          {stats && (
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 mb-8">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-medium text-gray-300">Storage Usage</p>
                <p className="text-sm text-gray-500">{formatBytes(stats.storageUsed)} of {formatBytes(stats.storageTotal)}</p>
              </div>
              <div className="w-full h-2 bg-gray-800 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${storagePct > 80 ? 'bg-red-500' : storagePct > 60 ? 'bg-yellow-500' : 'bg-blue-500'}`}
                  style={{ width: `${storagePct}%` }}
                />
              </div>
              <p className="text-xs text-gray-600 mt-2">{storagePct}% used</p>
            </div>
          )}

          {/* Quick Actions */}
          <div className="mb-8">
            <h3 className="text-sm font-semibold text-gray-400 mb-4">Quick Actions</h3>
            <div className="flex flex-wrap gap-3">
              <Link href="/files" className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg text-sm font-medium transition">
                🗂️ Browse Files
              </Link>
              <Link href="/scan" className="bg-gray-800 border border-gray-700 hover:bg-gray-750 text-gray-300 px-5 py-2 rounded-lg text-sm transition">
                🔍 Run Scan
              </Link>
              <Link href="/rules" className="bg-gray-800 border border-gray-700 hover:bg-gray-750 text-gray-300 px-5 py-2 rounded-lg text-sm transition">
                ⚙️ Manage Rules
              </Link>
            </div>
          </div>

          {/* Recent Files */}
          <div>
            <h3 className="text-sm font-semibold text-gray-400 mb-4">Recently Modified</h3>
            {loading ? (
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 animate-pulse">
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="flex gap-3 items-center">
                      <div className="w-6 h-6 bg-gray-800 rounded" />
                      <div className="w-40 h-3 bg-gray-800 rounded" />
                      <div className="ml-auto w-20 h-3 bg-gray-800 rounded" />
                    </div>
                  ))}
                </div>
              </div>
            ) : stats?.recentFiles.length ? (
              <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
                {stats.recentFiles.map((f, i) => (
                  <div key={i} className={`flex items-center gap-3 px-5 py-3 ${i < stats.recentFiles.length - 1 ? 'border-b border-gray-800' : ''}`}>
                    <span className="text-lg">{f.type === 'folder' ? '📁' : '📄'}</span>
                    <span className="text-sm text-gray-200 flex-1 truncate">{f.name}</span>
                    <span className="text-xs text-gray-500">
                      {new Date(f.modifiedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-10 text-center">
                <p className="text-gray-500">No recent activity found</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
