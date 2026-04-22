'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import Sidebar from '@/components/Sidebar'

interface Rule {
  id: string
  name: string
  description?: string
  fileType: string
  sourceLocation: string
  actionType: string
  actionTarget: string
  actionFormat: string
  isActive: boolean
  priority: number
  createdAt: string
}

export default function RulesPage() {
  const [rules, setRules] = useState<Rule[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/rules')
      .then(r => r.json())
      .then(data => setRules(Array.isArray(data) ? data : []))
      .catch(() => setRules([]))
      .finally(() => setLoading(false))
  }, [])

  const toggleActive = async (rule: Rule) => {
    const updated = { ...rule, isActive: !rule.isActive }
    setRules(prev => prev.map(r => r.id === rule.id ? updated : r))
    await fetch('/api/rules', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: rule.id, isActive: !rule.isActive }),
    })
  }

  const deleteRule = async (id: string) => {
    setRules(prev => prev.filter(r => r.id !== id))
    await fetch(`/api/rules?id=${id}`, { method: 'DELETE' })
  }

  const actionLabel = (rule: Rule) => {
    if (rule.actionType === 'move') return `Move to ${rule.actionTarget || '—'}`
    if (rule.actionType === 'copy') return `Copy to ${rule.actionTarget || '—'}`
    if (rule.actionType === 'rename') return `Rename → ${rule.actionFormat}`
    return rule.actionType
  }

  const conditionLabel = (rule: Rule) => {
    const parts = []
    if (rule.fileType) parts.push(`Type: ${rule.fileType}`)
    if (rule.sourceLocation) parts.push(`In: ${rule.sourceLocation}`)
    return parts.join(' · ') || 'Any file'
  }

  return (
    <div className="flex min-h-screen bg-gray-950">
      <Sidebar />
      <div className="ml-64 flex-1 p-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Rules</h1>
            <p className="text-gray-500 text-sm mt-1">Automated file organization rules</p>
          </div>
          <Link href="/rules/new" className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition">
            + New Rule
          </Link>
        </div>

        {loading ? (
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-8 animate-pulse">
            <div className="space-y-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-16 bg-gray-800 rounded-lg" />
              ))}
            </div>
          </div>
        ) : rules.length === 0 ? (
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-16 text-center">
            <div className="text-5xl mb-4">⚙️</div>
            <p className="text-gray-400 mb-2">No rules defined yet</p>
            <p className="text-gray-600 text-sm mb-6">Rules automate file organisation based on conditions you set</p>
            <Link href="/rules/new" className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg text-sm inline-block transition">
              Create your first rule
            </Link>
          </div>
        ) : (
          <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
            {rules.sort((a, b) => a.priority - b.priority).map((rule, idx) => (
              <div key={rule.id} className={`flex items-center justify-between p-5 ${idx < rules.length - 1 ? 'border-b border-gray-800' : ''}`}>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-1.5 flex-wrap">
                    <span className="text-xl">{rule.actionType === 'move' ? '📦' : rule.actionType === 'copy' ? '📄' : '✏️'}</span>
                    <span className={`font-medium truncate ${rule.isActive ? 'text-white' : 'text-gray-500'}`}>{rule.name}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${rule.isActive ? 'bg-green-500/20 text-green-500' : 'bg-gray-700 text-gray-400'}`}>
                      {rule.isActive ? 'Active' : 'Disabled'}
                    </span>
                    <span className="text-xs text-gray-600 bg-gray-800 px-2 py-0.5 rounded shrink-0">Priority {rule.priority}</span>
                  </div>
                  <p className="text-sm text-gray-400 mb-0.5">📋 {conditionLabel(rule)}</p>
                  <p className="text-sm text-blue-400">🎯 {actionLabel(rule)}</p>
                </div>
                <div className="flex gap-2 ml-4 shrink-0">
                  <button
                    onClick={() => toggleActive(rule)}
                    className={`px-3 py-1.5 rounded-lg text-xs transition border ${rule.isActive ? 'border-green-500/30 text-green-500 bg-green-500/10 hover:bg-green-500/20' : 'border-gray-700 text-gray-400 hover:border-gray-600'}`}
                  >
                    {rule.isActive ? '⚡ Active' : '⏸ Off'}
                  </button>
                  <button
                    onClick={() => deleteRule(rule.id)}
                    className="px-3 py-1.5 rounded-lg text-xs text-red-500 border border-red-500/30 hover:bg-red-500/10 transition"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
