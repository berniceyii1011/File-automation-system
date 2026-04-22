'use client'

import { signIn } from 'next-auth/react'

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-10 w-full max-w-md text-center">
        <div className="text-5xl mb-4">🗂️</div>
        <h1 className="text-2xl font-bold text-white mb-2">File Organizer</h1>
        <p className="text-gray-500 text-sm mb-8">Sign in to manage your OneDrive files</p>

        <button
          onClick={() => signIn('microsoft-entra-id', { callbackUrl: '/dashboard' })}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-medium transition"
        >
          Sign in with Microsoft
        </button>

        <p className="text-gray-700 text-xs mt-6">
          Requires access to your Microsoft account and OneDrive files
        </p>
      </div>
    </div>
  )
}
