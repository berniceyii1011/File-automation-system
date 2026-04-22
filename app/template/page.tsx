'use client'

import Link from 'next/link'
import Sidebar from '@/components/Sidebar'

export default function TemplatesPlaceholder() {
  return (
    <div className="flex min-h-screen bg-gray-950">
      <Sidebar />
      <div className="ml-64 flex-1 p-8">
        <h1 className="text-2xl font-bold text-white mb-2">Templates</h1>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-10 text-center">
          <p className="text-gray-400 mb-4">Template management is being implemented by another team member.</p>
          <p className="text-gray-500 text-sm">Please check back later.</p>
          <Link href="/scan" className="inline-block mt-6 text-blue-500 hover:underline">← Back to Scan</Link>
        </div>
      </div>
    </div>
  )
}