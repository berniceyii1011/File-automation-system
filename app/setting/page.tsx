'use client'

import { useSession, signIn } from 'next-auth/react'
import Sidebar from '@/components/Sidebar'
import UserMenu from '@/components/UserMenu'

export default function SettingPage() {
  const { data: session, status } = useSession()

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen bg-gray-950">
        <Sidebar />
        <div className="ml-64 flex-1 p-8 flex items-center justify-center">
          <p className="text-gray-500 animate-pulse">Loading...</p>
        </div>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="flex min-h-screen bg-gray-950">
        <Sidebar />
        <div className="ml-64 flex-1 p-8 flex items-center justify-center">
          <div className="text-center">
            <div className="text-5xl mb-4">🔐</div>
            <p className="text-white font-semibold mb-4">Sign in to access settings</p>
            <button
              onClick={() => signIn('microsoft-entra-id')}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg transition"
            >
              Sign in with Microsoft
            </button>
          </div>
        </div>
      </div>
    )
  }

  const userName = session.user?.name || 'User'
  const userEmail = session.user?.email || ''

  return (
    <div className="flex min-h-screen bg-gray-950">
      <Sidebar />
      <div className="ml-64 flex-1">
        <div className="sticky top-0 z-10 bg-gray-950/95 backdrop-blur-sm border-b border-gray-800 px-8 py-4 flex justify-end items-center">
          <UserMenu userName={userName} userEmail={userEmail} />
        </div>

        <div className="p-8 max-w-2xl">
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-white">Settings</h1>
            <p className="text-gray-500 text-sm mt-1">Configure your account and application preferences</p>
          </div>

          {/* Account */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-5">
            <h3 className="font-semibold text-white mb-4">Account</h3>
            <div className="space-y-3">
              <div className="flex justify-between items-center py-2 border-b border-gray-800">
                <div>
                  <p className="text-sm text-gray-300">Name</p>
                  <p className="text-xs text-gray-500">{userName}</p>
                </div>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-gray-800">
                <div>
                  <p className="text-sm text-gray-300">Email</p>
                  <p className="text-xs text-gray-500">{userEmail}</p>
                </div>
              </div>
              <div className="flex justify-between items-center py-2">
                <div>
                  <p className="text-sm text-gray-300">Authentication</p>
                  <p className="text-xs text-gray-500">Microsoft Entra ID</p>
                </div>
                <span className="text-xs text-green-500 bg-green-500/10 px-2 py-1 rounded-full">Connected</span>
              </div>
            </div>
          </div>

          {/* OneDrive */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-5">
            <h3 className="font-semibold text-white mb-4">OneDrive Access</h3>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-300">Files.ReadWrite permission</p>
                <p className="text-xs text-gray-500 mt-1">Allows reading and modifying your OneDrive files</p>
              </div>
              <span className="text-xs text-green-500 bg-green-500/10 px-2 py-1 rounded-full">Granted</span>
            </div>
          </div>

          {/* Preferences */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
            <h3 className="font-semibold text-white mb-4">Preferences</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-300">Default view</p>
                  <p className="text-xs text-gray-500">How files are displayed by default</p>
                </div>
                <select className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-gray-300 focus:outline-none focus:border-blue-500">
                  <option>Grid</option>
                  <option>List</option>
                </select>
              </div>
              <div className="flex items-center justify-between border-t border-gray-800 pt-4">
                <div>
                  <p className="text-sm text-gray-300">Confirm before delete</p>
                  <p className="text-xs text-gray-500">Show confirmation dialog when deleting files</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" defaultChecked className="sr-only peer" />
                  <div className="w-9 h-5 bg-gray-700 peer-checked:bg-blue-600 rounded-full transition peer-checked:after:translate-x-4 after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-4 after:h-4 after:bg-white after:rounded-full after:transition" />
                </label>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
