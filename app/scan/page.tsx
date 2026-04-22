'use client'

import { useState, useEffect, useRef } from 'react'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import Sidebar from '@/components/Sidebar'

interface Template {
  id: string
  name: string
  requiredItems: string[]
}

interface NamingIssue {
  found: string
  expected: string
  path: string
}

interface MissingItem {
  path: string
  type: 'file' | 'folder'
}

interface UnexpectedFolder {
  path: string
}

interface SuggestedFix {
  type: 'rename' | 'create' | 'move'
  description: string
  from?: string
  to?: string
}

interface ScanResult {
  scanId: string
  scannedPath: string
  scannedAt: string
  durationMs: number
  templateUsed?: string
  templateId?: string
  user: string
  totalFolders: number
  totalFiles: number
  expectedItems: number
  matchedItems: number
  missingItems: MissingItem[]
  namingIssues: NamingIssue[]
  unexpectedFolders: UnexpectedFolder[]
  ruleViolations: string[]
  suggestedFixes: SuggestedFix[]
  folderStructureScore: number
  fileCompletenessScore: number
  namingConventionScore: number
  ruleComplianceScore: number
  overallScore: number
  fileTypeStats: { category: string; count: number; sizeMB: number }[]
}

// Helper to fetch folder contents 
async function fetchFolderContents(token: string, path: string): Promise<{ name: string; id: string; path: string }[]> {
  const endpoint = path === '/' || path === ''
    ? 'https://graph.microsoft.com/v1.0/me/drive/root/children?$select=id,name,folder&$top=200'
    : `https://graph.microsoft.com/v1.0/me/drive/root:${path}:/children?$select=id,name,folder&$top=200`
  
  const res = await fetch(endpoint, { headers: { Authorization: `Bearer ${token}` } })
  if (!res.ok) return []
  const data = await res.json()
  const items = data.value || []
  // Return only folders
  return items.filter((i: any) => i.folder).map((f: any) => ({
    name: f.name,
    id: f.id,
    path: path === '/' ? `/${f.name}` : `${path}/${f.name}`,
  }))
}

export default function ScanPage() {
  const { data: session } = useSession()
  const [folderPath, setFolderPath] = useState('/')
  const [folderContents, setFolderContents] = useState<{ name: string; id: string; path: string }[]>([])
  const [loadingFolder, setLoadingFolder] = useState(false)
  const [templates, setTemplates] = useState<Template[]>([])
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [scanning, setScanning] = useState(false)
  const [result, setResult] = useState<ScanResult | null>(null)
  const [error, setError] = useState('')
  const resultsRef = useRef<HTMLDivElement>(null)

  // Load templates on mount
  useEffect(() => {
    fetch('/api/templates')
      .then(res => res.json())
      .then(data => setTemplates(Array.isArray(data) ? data : []))
      .catch(() => setTemplates([]))
  }, [])

  // Load folder contents when path changes
  useEffect(() => {
    if (!session?.accessToken) return
    const loadFolders = async () => {
      setLoadingFolder(true)
      const folders = await fetchFolderContents(session.accessToken!, folderPath)
      setFolderContents(folders)
      setLoadingFolder(false)
    }
    loadFolders()
  }, [folderPath, session?.accessToken])

  const navigateToFolder = (path: string) => {
    setFolderPath(path)
  }

  const checkPathExists = async (token: string, fullPath: string): Promise<boolean> => {
    const cleanPath = fullPath.replace(/^\/+|\/+$/g, '')
    if (!cleanPath) return true
    const endpoint = `https://graph.microsoft.com/v1.0/me/drive/root:/${encodeURIComponent(cleanPath)}`
    const res = await fetch(endpoint, { headers: { Authorization: `Bearer ${token}` } })
    return res.ok
  }

  const getItemByPath = async (token: string, fullPath: string): Promise<any | null> => {
    const cleanPath = fullPath.replace(/^\/+|\/+$/g, '')
    if (!cleanPath) return null
    const endpoint = `https://graph.microsoft.com/v1.0/me/drive/root:/${encodeURIComponent(cleanPath)}`
    const res = await fetch(endpoint, { headers: { Authorization: `Bearer ${token}` } })
    if (!res.ok) return null
    return res.json()
  }

  const handleScan = async () => {
    if (!session?.accessToken) return
    setScanning(true)
    setError('')
    setResult(null)

    const startTime = performance.now()
    const token = session.accessToken
    const selectedTemplate = templates.find(t => t.id === selectedTemplateId)
    const userName = session.user?.name || 'User'

    try {
      const endpoint = folderPath === '/' || folderPath === ''
        ? 'https://graph.microsoft.com/v1.0/me/drive/root/children?$select=id,name,folder,file,size&$top=999'
        : `https://graph.microsoft.com/v1.0/me/drive/root:${folderPath}:/children?$select=id,name,folder,file,size&$top=999`

      const res = await fetch(endpoint, { headers: { Authorization: `Bearer ${token}` } })
      if (!res.ok) throw new Error('Could not access that folder.')
      const data = await res.json()
      const items: any[] = data.value || []

      const files = items.filter(i => i.file)
      const folders = items.filter(i => i.folder)
      const totalFiles = files.length
      const totalFolders = folders.length

      const getFileCategory = (filename: string): string => {
        const ext = filename.split('.').pop()?.toLowerCase() || ''
        const docExts = ['pdf', 'doc', 'docx', 'txt', 'xls', 'xlsx', 'ppt', 'pptx', 'md']
        const imageExts = ['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp']
        const videoExts = ['mp4', 'mov', 'avi', 'mkv']
        const audioExts = ['mp3', 'wav', 'flac', 'aac']
        if (docExts.includes(ext)) return 'Documents'
        if (imageExts.includes(ext)) return 'Images'
        if (videoExts.includes(ext)) return 'Videos'
        if (audioExts.includes(ext)) return 'Audio'
        return 'Documents'
      }
      const categoryMap: Record<string, { count: number; sizeBytes: number }> = {
        Documents: { count: 0, sizeBytes: 0 },
        Images: { count: 0, sizeBytes: 0 },
        Videos: { count: 0, sizeBytes: 0 },
        Audio: { count: 0, sizeBytes: 0 },
      }
      for (const file of files) {
        const cat = getFileCategory(file.name)
        categoryMap[cat].count++
        categoryMap[cat].sizeBytes += file.size || 0
      }
      const fileTypeStats = Object.entries(categoryMap).map(([category, { count, sizeBytes }]) => ({
        category,
        count,
        sizeMB: sizeBytes / (1024 * 1024),
      }))

      let expectedItems = 0
      let matchedItems = 0
      const missing: MissingItem[] = []
      const namingIssues: NamingIssue[] = []
      const unexpectedFolders: UnexpectedFolder[] = []
      const suggestedFixes: SuggestedFix[] = []

      if (selectedTemplate && selectedTemplate.requiredItems.length > 0) {
        expectedItems = selectedTemplate.requiredItems.length

        for (const requiredPath of selectedTemplate.requiredItems) {
          const fullPath = folderPath === '/' ? requiredPath : `${folderPath}/${requiredPath}`
          const exists = await checkPathExists(token, fullPath)
          if (!exists) {
            const isFile = requiredPath.includes('.') && !requiredPath.endsWith('/')
            missing.push({ path: requiredPath, type: isFile ? 'file' : 'folder' })
            suggestedFixes.push({
              type: 'create',
              description: `Create missing ${isFile ? 'file' : 'folder'}: ${requiredPath}`,
            })
          } else {
            matchedItems++
          }
        }

        for (const folder of folders) {
          const relativePath = folderPath === '/'
            ? folder.name
            : `${folderPath.replace(/^\/+/, '')}/${folder.name}`
          if (!selectedTemplate.requiredItems.some(req => req === relativePath || req.startsWith(relativePath + '/'))) {
            unexpectedFolders.push({ path: relativePath })
            suggestedFixes.push({
              type: 'move',
              description: `Unexpected folder: ${relativePath}. Consider moving or deleting.`,
            })
          }
        }
      }

      const folderStructureScore = expectedItems > 0
        ? Math.round((matchedItems / expectedItems) * 100)
        : 100
      const fileCompletenessScore = expectedItems > 0
        ? Math.round(((expectedItems - missing.filter(m => m.type === 'file').length) / expectedItems) * 100)
        : 100
      const namingConventionScore = 100
      const ruleComplianceScore = 100
      const overallScore = Math.round(
        (folderStructureScore + fileCompletenessScore + namingConventionScore + ruleComplianceScore) / 4
      )

      const durationMs = performance.now() - startTime
      const scanId = `SCN-${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}`

      const scanResult: ScanResult = {
        scanId,
        scannedPath: folderPath || '/',
        scannedAt: new Date().toISOString(),
        durationMs,
        templateUsed: selectedTemplate?.name,
        templateId: selectedTemplateId,
        user: userName,
        totalFolders,
        totalFiles,
        expectedItems,
        matchedItems,
        missingItems: missing,
        namingIssues,
        unexpectedFolders,
        ruleViolations: [],
        suggestedFixes,
        folderStructureScore,
        fileCompletenessScore,
        namingConventionScore,
        ruleComplianceScore,
        overallScore,
        fileTypeStats,
      }
      setResult(scanResult)

      await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(scanResult),
      })

      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth' }), 100)
    } catch (err: any) {
      setError(err.message || 'Scan failed')
    } finally {
      setScanning(false)
    }
  }

  const downloadJSON = () => {
    if (!result) return
    const dataStr = JSON.stringify(result, null, 2)
    const blob = new Blob([dataStr], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `scan_${result.scanId}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const getComplianceStatus = (score: number) => {
    if (score >= 90) return { text: 'Good', color: 'text-green-500', bg: 'bg-green-500/20', emoji: '🟢' }
    if (score >= 70) return { text: 'Moderate', color: 'text-yellow-500', bg: 'bg-yellow-500/20', emoji: '🟡' }
    return { text: 'Poor', color: 'text-red-500', bg: 'bg-red-500/20', emoji: '🔴' }
  }

  // Generate breadcrumb from path
  const breadcrumbs = folderPath === '/'
    ? [{ name: 'Root', path: '/' }]
    : [
        { name: 'Root', path: '/' },
        ...folderPath.split('/').filter(Boolean).map((seg, i, arr) => ({
          name: seg,
          path: '/' + arr.slice(0, i + 1).join('/'),
        })),
      ]

  return (
    <div className="flex min-h-screen bg-gray-950">
      <Sidebar />
      <div className="ml-64 flex-1 p-8">
        <h1 className="text-2xl font-bold text-white mb-2">Scan</h1>

        <div className="max-w-4xl">
          {/* Step 1: Select Folder - with browser (no confirm button) */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center">1</div>
              <h3 className="font-semibold text-white">Select Folder</h3>
            </div>

            {/* Breadcrumb navigation */}
            <div className="flex items-center gap-2 mb-4 flex-wrap">
              {breadcrumbs.map((crumb, idx) => (
                <div key={crumb.path} className="flex items-center">
                  {idx > 0 && <span className="text-gray-600 mx-1">/</span>}
                  <button
                    onClick={() => setFolderPath(crumb.path)}
                    className={`text-sm ${idx === breadcrumbs.length - 1 ? 'text-white font-medium' : 'text-gray-400 hover:text-gray-200'}`}
                  >
                    {crumb.name}
                  </button>
                </div>
              ))}
            </div>

            {/* Folder list */}
            {loadingFolder ? (
              <div className="text-gray-500 text-sm py-4">Loading folders...</div>
            ) : folderContents.length === 0 ? (
              <div className="text-gray-500 text-sm py-4">No subfolders found in this location.</div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4 max-h-64 overflow-y-auto">
                {folderContents.map(folder => (
                  <button
                    key={folder.id}
                    onClick={() => navigateToFolder(folder.path)}
                    className="flex items-center gap-2 px-3 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg text-left text-sm text-gray-300 transition"
                  >
                    <span>📁</span>
                    <span className="truncate">{folder.name}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Current path display (no button) */}
            <div className="mt-3">
              <p className="text-xs text-gray-500 mb-1">Selected path:</p>
              <code className="text-sm text-gray-300 bg-gray-800 px-2 py-1 rounded block truncate">
                {folderPath === '/' ? 'Root' : folderPath}
              </code>
            </div>
            <p className="text-xs text-gray-600 mt-2">
              Click on any folder to browse inside. The scan will use the currently selected path.
            </p>
          </div>

          {/* Step 2: Select Template */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center">2</div>
              <h3 className="font-semibold text-white">Select Template</h3>
            </div>
            <select
              value={selectedTemplateId}
              onChange={e => setSelectedTemplateId(e.target.value)}
              className="w-full bg-gray-950 border border-gray-700 rounded-lg px-4 py-3 text-white text-sm mb-2"
            >
              <option value="">— No template (basic scan only) —</option>
              {templates.map(t => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
            <div className="text-left">
              <Link href="/templates" className="text-xs text-blue-500 hover:underline">
                + Manage Template
              </Link>
            </div>
          </div>

          {error && (
            <div className="bg-red-900/30 border border-red-700 rounded-lg px-4 py-3 text-red-400 text-sm mb-4">
              {error}
            </div>
          )}

          <button
            onClick={handleScan}
            disabled={scanning || !session}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-3 rounded-lg font-medium transition"
          >
            {scanning ? 'Scanning OneDrive...' : 'Start Scan'}
          </button>

          {/* Results */}
          {result && (
            <div ref={resultsRef} className="mt-10 space-y-6">
              {/* === NEW: Scan Information Card === */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
                <h2 className="text-xl font-bold text-white mb-4">📋 Scan Information</h2>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-gray-500">Scan date & time</p>
                    <p className="text-white font-medium">{new Date(result.scannedAt).toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Duration</p>
                    <p className="text-white font-medium">{result.durationMs.toFixed(0)} ms</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Template used</p>
                    <p className="text-white font-medium">
                      {result.templateUsed ? result.templateUsed : 'No Template – basic scan'}
                    </p>
                  </div>
                </div>
              </div>

              {/* 1. Overall Compliance Score */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 text-center">
                <h2 className="text-xl font-bold text-white mb-2">Overall Compliance Score</h2>
                <p className={`text-6xl font-bold ${getComplianceStatus(result.overallScore).color}`}>
                  {result.overallScore}%
                </p>
                <div className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gray-800">
                  <span className="text-lg">{getComplianceStatus(result.overallScore).emoji}</span>
                  <span className={`font-semibold ${getComplianceStatus(result.overallScore).color}`}>
                    {getComplianceStatus(result.overallScore).text}
                  </span>
                  <span className="text-gray-400 text-sm">
                    ({result.overallScore >= 90 ? '≥ 90%' : result.overallScore >= 70 ? '70–89%' : '< 70%'})
                  </span>
                </div>
                <p className="text-gray-500 text-sm mt-3">
                  Matched {result.matchedItems} out of {result.expectedItems} expected items
                </p>
              </div>

              {/* Simple Summary (updated: added Total Folders Scanned) */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
                <h2 className="text-xl font-bold text-white mb-4">📊 Simple Summary</h2>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-center">
                  <div className="bg-gray-800/50 rounded-lg p-4">
                    <p className="text-3xl font-bold text-white">{result.totalFolders}</p>
                    <p className="text-xs text-gray-400">Total Folders Scanned</p>
                  </div>
                  <div className="bg-gray-800/50 rounded-lg p-4">
                    <p className="text-3xl font-bold text-white">{result.totalFiles}</p>
                    <p className="text-xs text-gray-400">Total Files Scanned</p>
                  </div>
                  <div className="bg-gray-800/50 rounded-lg p-4">
                    <p className="text-3xl font-bold text-green-500">{result.matchedItems}</p>
                    <p className="text-xs text-gray-400">Correct</p>
                  </div>
                  <div className="bg-gray-800/50 rounded-lg p-4">
                    <p className="text-3xl font-bold text-red-500">{result.missingItems.length}</p>
                    <p className="text-xs text-gray-400">Missing</p>
                  </div>
                  <div className="bg-gray-800/50 rounded-lg p-4">
                    <p className="text-3xl font-bold text-yellow-500">{result.namingIssues.length + result.unexpectedFolders.length}</p>
                    <p className="text-xs text-gray-400">Incorrect</p>
                  </div>
                </div>
              </div>

              {/* Issues Overview (compact) */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
                <h2 className="text-xl font-bold text-white mb-4">📋 Issues Overview</h2>
                <div className="space-y-3">
                  <div>
                    <p className="text-red-500 font-semibold">Missing Files:</p>
                    {result.missingItems.length > 0 ? (
                      <ul className="list-disc list-inside text-sm text-gray-300 ml-2">
                        {result.missingItems.map(m => <li key={m.path}>{m.path}</li>)}
                      </ul>
                    ) : <p className="text-green-500 text-sm ml-2">✅ No missing files</p>}
                  </div>
                  <div>
                    <p className="text-yellow-500 font-semibold">Issues:</p>
                    {result.namingIssues.length > 0 ? (
                      <ul className="list-disc list-inside text-sm text-gray-300 ml-2">
                        {result.namingIssues.map(n => <li key={n.path}>{n.found} → rename to {n.expected}</li>)}
                      </ul>
                    ) : <p className="text-green-500 text-sm ml-2">✅ No naming issues</p>}
                  </div>
                  <div>
                    <p className="text-yellow-500 font-semibold">Structure:</p>
                    {result.unexpectedFolders.length > 0 || result.missingItems.some(m => m.type === 'folder') ? (
                      <ul className="list-disc list-inside text-sm text-gray-300 ml-2">
                        {result.missingItems.filter(m => m.type === 'folder').map(m => <li key={m.path}>❌ {m.path} missing</li>)}
                        {result.unexpectedFolders.map(f => <li key={f.path}>⚠ Extra folder: {f.path}</li>)}
                      </ul>
                    ) : <p className="text-green-500 text-sm ml-2">✅ Structure OK</p>}
                  </div>
                  <div>
                    <p className="text-blue-500 font-semibold">Suggestions:</p>
                    {result.suggestedFixes.length > 0 ? (
                      <ul className="list-disc list-inside text-sm text-gray-300 ml-2">
                        {result.suggestedFixes.slice(0, 5).map((fix, idx) => <li key={idx}>{fix.description}</li>)}
                        {result.suggestedFixes.length > 5 && <li>+ {result.suggestedFixes.length - 5} more...</li>}
                      </ul>
                    ) : <p className="text-green-500 text-sm ml-2">✅ No suggestions needed</p>}
                  </div>
                </div>
              </div>

              {/* Folder Structure Status (detailed) */}
              {result.templateUsed && (
                <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
                  <h2 className="text-xl font-bold text-white mb-4">📁 Folder Structure Status</h2>
                  <div className="space-y-2">
                    <p className="text-green-500 text-sm">✅ Correct items: {result.matchedItems}</p>
                    <p className="text-red-500 text-sm">❌ Missing: {result.missingItems.length} item(s)</p>
                    {result.missingItems.slice(0, 5).map(m => (
                      <div key={m.path} className="text-red-400 text-xs ml-4">• {m.path}</div>
                    ))}
                    {result.unexpectedFolders.length > 0 && (
                      <>
                        <p className="text-yellow-500 text-sm mt-2">⚠ Extra folders found (not in template):</p>
                        {result.unexpectedFolders.map(f => (
                          <div key={f.path} className="text-yellow-400 text-xs ml-4">• {f.path}</div>
                        ))}
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Missing Files (detailed) */}
              {result.missingItems.length > 0 && (
                <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
                  <h2 className="text-xl font-bold text-white mb-4">🔴 Missing Files / Folders</h2>
                  <ul className="space-y-1">
                    {result.missingItems.map(m => (
                      <li key={m.path} className="text-red-400 text-sm font-mono">❌ {m.path}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Incorrect / Violating Files (detailed) */}
              {(result.namingIssues.length > 0 || result.unexpectedFolders.length > 0) && (
                <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
                  <h2 className="text-xl font-bold text-white mb-4">🟡 Incorrect / Violating Files</h2>
                  {result.namingIssues.length > 0 && (
                    <div className="mb-4">
                      <p className="text-yellow-500 text-sm font-semibold mb-2">Naming Issues:</p>
                      <ul className="space-y-1">
                        {result.namingIssues.map(n => (
                          <li key={n.path} className="text-yellow-400 text-sm">
                            {n.found} → should be {n.expected}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {result.unexpectedFolders.length > 0 && (
                    <div>
                      <p className="text-yellow-500 text-sm font-semibold mb-2">Wrong Location / Extra Items:</p>
                      <ul className="space-y-1">
                        {result.unexpectedFolders.map(f => (
                          <li key={f.path} className="text-yellow-400 text-sm">
                            📁 {f.path} → not expected in template
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Suggested Fix Actions */}
              {result.suggestedFixes.length > 0 && (
                <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
                  <h2 className="text-xl font-bold text-white mb-4">🔧 Suggested Fix Actions</h2>
                  <ul className="space-y-2">
                    {result.suggestedFixes.map((fix, idx) => (
                      <li key={idx} className="text-sm text-gray-300">
                        {fix.type === 'rename' && `✏️ ${fix.description}`}
                        {fix.type === 'create' && `📄 ${fix.description}`}
                        {fix.type === 'move' && `📦 ${fix.description}`}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Compliance Breakdown */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
                <h2 className="text-xl font-bold text-white mb-4">📊 Compliance Breakdown</h2>
                <div className="grid grid-cols-2 gap-4">
                  <div><p className="text-gray-500">Folder Structure</p><div className="w-full bg-gray-700 rounded-full h-2"><div className="bg-blue-500 h-2 rounded-full" style={{ width: `${result.folderStructureScore}%` }}></div></div><p className="text-right text-sm">{result.folderStructureScore}%</p></div>
                  <div><p className="text-gray-500">File Completeness</p><div className="w-full bg-gray-700 rounded-full h-2"><div className="bg-blue-500 h-2 rounded-full" style={{ width: `${result.fileCompletenessScore}%` }}></div></div><p className="text-right text-sm">{result.fileCompletenessScore}%</p></div>
                  <div><p className="text-gray-500">Naming Convention</p><div className="w-full bg-gray-700 rounded-full h-2"><div className="bg-blue-500 h-2 rounded-full" style={{ width: `${result.namingConventionScore}%` }}></div></div><p className="text-right text-sm">{result.namingConventionScore}%</p></div>
                  <div><p className="text-gray-500">Rule Compliance</p><div className="w-full bg-gray-700 rounded-full h-2"><div className="bg-blue-500 h-2 rounded-full" style={{ width: `${result.ruleComplianceScore}%` }}></div></div><p className="text-right text-sm">{result.ruleComplianceScore}%</p></div>
                </div>
              </div>

              {/* File Type Breakdown */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
                <h2 className="text-xl font-bold text-white mb-4">📁 File Type Breakdown</h2>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {result.fileTypeStats.map(stat => (
                    <div key={stat.category} className="bg-gray-800/50 rounded-lg p-3 text-center">
                      <p className="text-2xl font-bold text-white">{stat.count}</p>
                      <p className="text-xs text-gray-500">Files</p>
                      <p className="text-sm text-blue-400">{stat.sizeMB.toFixed(1)} MB</p>
                      <p className="text-xs text-gray-600 mt-1">{stat.category}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Download JSON */}
              <div className="flex justify-end">
                <button
                  onClick={downloadJSON}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg text-sm font-medium transition"
                >
                  📥 Download JSON Report
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}