'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import Sidebar from '@/components/Sidebar'

interface Report {
  id: string
  scanId?: string
  scannedPath: string
  scannedAt: string
  durationMs: number
  templateUsed?: string
  user: string
  totalFolders: number
  totalFiles: number
  expectedItems: number
  matchedItems: number
  missingItems: { path: string; type: string }[]
  namingIssues: { found: string; expected: string; path: string }[]
  unexpectedFolders: { path: string }[]
  suggestedFixes: { type: string; description: string }[]
  folderStructureScore: number
  fileCompletenessScore: number
  namingConventionScore: number
  ruleComplianceScore: number
  overallScore: number
  fileTypeStats: { category: string; count: number; sizeMB: number }[]
}

export default function ReportListPage() {
  const [reports, setReports] = useState<Report[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedReport, setSelectedReport] = useState<Report | null>(null)
  const [folderFilter, setFolderFilter] = useState<string[]>([]) // array of selected folder paths
  const [showFilterDropdown, setShowFilterDropdown] = useState(false)

  // All unique folder paths from reports
  const [availableFolders, setAvailableFolders] = useState<string[]>([])

  const fetchReports = async () => {
    try {
      const res = await fetch('/api/reports')
      const data = await res.json()
      const reportsData = Array.isArray(data) ? data : []
      setReports(reportsData)

      // Extract unique scannedPath values
      const folders = Array.from(new Set(reportsData.map((r: Report) => r.scannedPath)))
      setAvailableFolders(folders)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchReports()
  }, [])

  const deleteReport = async (id: string) => {
    if (!confirm('Delete this report?')) return
    await fetch(`/api/reports?id=${id}`, { method: 'DELETE' })
    setReports(prev => prev.filter(r => r.id !== id))
    // Also update available folders (optional)
    setAvailableFolders(prev => Array.from(new Set(prev.filter(f => reports.some(r => r.scannedPath === f)))))
  }

  const downloadJSON = (report: Report) => {
    const dataStr = JSON.stringify(report, null, 2)
    const blob = new Blob([dataStr], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `report_${report.id}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const getComplianceStatus = (score: number) => {
    if (score >= 90) return { text: 'Good', color: 'text-green-500', emoji: '🟢' }
    if (score >= 70) return { text: 'Moderate', color: 'text-yellow-500', emoji: '🟡' }
    return { text: 'Poor', color: 'text-red-500', emoji: '🔴' }
  }

  // Helper to format path for display
  const formatPath = (path: string) => path === '/' ? 'Root' : path

  // Filter reports based on selected folders
  const filteredReports = folderFilter.length === 0
    ? reports
    : reports.filter(report => folderFilter.includes(report.scannedPath))

  // Toggle a folder in the filter selection
  const toggleFolder = (folder: string) => {
    setFolderFilter(prev =>
      prev.includes(folder) ? prev.filter(f => f !== folder) : [...prev, folder]
    )
  }

  // Clear all selected folders
  const clearFilter = () => {
    setFolderFilter([])
  }

  return (
    <div className="flex min-h-screen bg-gray-950">
      <Sidebar />
      <div className="ml-64 flex-1 p-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Reports</h1>
            <p className="text-gray-500 text-sm mt-1">View and download compliance reports</p>
          </div>
          <Link href="/scan" className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm">+ New Scan</Link>
        </div>

        {/* Filter Section */}
        {reports.length > 0 && (
          <div className="mb-6 bg-gray-900 border border-gray-800 rounded-xl p-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="relative">
                <button
                  onClick={() => setShowFilterDropdown(!showFilterDropdown)}
                  className="flex items-center gap-2 px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-gray-300 hover:bg-gray-750 transition"
                >
                  <span>📁 Filter by folder</span>
                  <span className="text-xs">{folderFilter.length > 0 ? `(${folderFilter.length})` : ''}</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {showFilterDropdown && (
                  <div className="absolute left-0 mt-2 w-64 bg-gray-800 border border-gray-700 rounded-lg shadow-lg z-20 max-h-64 overflow-y-auto">
                    <div className="p-2">
                      <div className="flex justify-between items-center border-b border-gray-700 pb-2 mb-2">
                        <span className="text-xs text-gray-400">Select folders</span>
                        <button
                          onClick={clearFilter}
                          className="text-xs text-blue-500 hover:underline"
                        >
                          Clear all
                        </button>
                      </div>
                      {availableFolders.map(folder => (
                        <label key={folder} className="flex items-center gap-2 px-2 py-1.5 hover:bg-gray-700 rounded cursor-pointer">
                          <input
                            type="checkbox"
                            checked={folderFilter.includes(folder)}
                            onChange={() => toggleFolder(folder)}
                            className="w-4 h-4 rounded border-gray-600 bg-gray-700 text-blue-600 focus:ring-blue-500 accent-blue-600"
                          />
                          <span className="text-sm text-gray-300">{formatPath(folder)}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Active filter tags */}
              {folderFilter.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {folderFilter.map(folder => (
                    <span
                      key={folder}
                      className="inline-flex items-center gap-1 px-2 py-1 bg-blue-600/20 text-blue-400 text-xs rounded-full"
                    >
                      {formatPath(folder)}
                      <button
                        onClick={() => toggleFolder(folder)}
                        className="hover:text-white"
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                  <button
                    onClick={clearFilter}
                    className="text-xs text-gray-500 hover:text-gray-300"
                  >
                    Clear all
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {loading ? (
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-8 animate-pulse">Loading reports...</div>
        ) : filteredReports.length === 0 ? (
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-16 text-center">
            <div className="text-6xl mb-4">📄</div>
            <p className="text-gray-500 mb-3">
              {folderFilter.length > 0 ? 'No reports match the selected folder filter.' : 'No reports yet'}
            </p>
            <p className="text-gray-600 text-sm mb-6">
              {folderFilter.length > 0 ? 'Try changing the filter or run a new scan.' : 'Run a scan to generate compliance reports'}
            </p>
            <Link href="/scan" className="bg-blue-600 text-white px-5 py-2 rounded-lg inline-flex gap-2">🔍 Go to Scan</Link>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredReports.map(report => (
              <div key={report.id} className="bg-gray-900 border border-gray-800 rounded-xl p-5">
                <div className="flex justify-between items-start flex-wrap gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`text-xs px-2 py-0.5 rounded ${report.overallScore >= 80 ? 'bg-green-500/20 text-green-500' : report.overallScore >= 50 ? 'bg-yellow-500/20 text-yellow-500' : 'bg-red-500/20 text-red-500'}`}>
                        Score: {report.overallScore}%
                      </span>
                      <span className="text-xs text-gray-500">{new Date(report.scannedAt).toLocaleString()}</span>
                    </div>
                    <p className="font-medium text-white mb-1">Scan of {formatPath(report.scannedPath)}</p>
                    <p className="text-xs text-gray-500 mb-2">📁 {formatPath(report.scannedPath)}</p>
                    <p className="text-xs text-gray-600">
                      Template: {report.templateUsed || 'None'} · Duration: {report.durationMs.toFixed(0)} ms
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => setSelectedReport(report)} className="px-3 py-1.5 border border-gray-700 rounded-lg text-gray-400 text-xs hover:text-white">👁️ View Details</button>
                    <button onClick={() => downloadJSON(report)} className="px-3 py-1.5 border border-gray-700 rounded-lg text-gray-400 text-xs hover:text-white">📥 Download JSON Report</button>
                    <button onClick={() => deleteReport(report.id)} className="px-3 py-1.5 border border-red-500/30 rounded-lg text-red-500 text-xs">🗑️ Delete</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal – unchanged */}
      {selectedReport && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 overflow-auto" onClick={() => setSelectedReport(null)}>
          <div className="bg-gray-900 border border-gray-800 rounded-xl max-w-4xl w-full max-h-[90vh] overflow-auto p-6" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-4 sticky top-0 bg-gray-900 pb-2">
              <h2 className="text-xl font-bold text-white">Report Details</h2>
              <button onClick={() => setSelectedReport(null)} className="text-gray-500 hover:text-white text-xl">✕</button>
            </div>

            <div className="space-y-6">
              {/* Scan Information */}
              <div className="bg-gray-800/50 rounded-xl p-4">
                <h3 className="text-lg font-semibold text-white mb-3">📋 Scan Information</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                  <div><span className="text-gray-500">Date & time:</span><br />{new Date(selectedReport.scannedAt).toLocaleString()}</div>
                  <div><span className="text-gray-500">Duration:</span><br />{selectedReport.durationMs.toFixed(0)} ms</div>
                  <div><span className="text-gray-500">Template used:</span><br />{selectedReport.templateUsed || 'No Template – basic scan'}</div>
                  <div className="col-span-2 md:col-span-3"><span className="text-gray-500">Path:</span><br />{formatPath(selectedReport.scannedPath)}</div>
                </div>
              </div>

              {/* Overall Compliance Score */}
              <div className="text-center bg-gray-800/50 rounded-xl p-5">
                <h3 className="text-xl font-bold text-white mb-2">Overall Compliance Score</h3>
                <p className={`text-6xl font-bold ${getComplianceStatus(selectedReport.overallScore).color}`}>
                  {selectedReport.overallScore}%
                </p>
                <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gray-700">
                  <span>{getComplianceStatus(selectedReport.overallScore).emoji}</span>
                  <span className={`font-semibold ${getComplianceStatus(selectedReport.overallScore).color}`}>
                    {getComplianceStatus(selectedReport.overallScore).text}
                  </span>
                </div>
                <p className="text-gray-400 text-sm mt-2">
                  Matched {selectedReport.matchedItems} out of {selectedReport.expectedItems} expected items
                </p>
              </div>

              {/* Simple Summary */}
              <div className="bg-gray-800/50 rounded-xl p-4">
                <h3 className="text-lg font-semibold text-white mb-3">📊 Simple Summary</h3>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-center">
                  <div><p className="text-2xl font-bold text-white">{selectedReport.totalFolders}</p><p className="text-xs text-gray-400">Folders</p></div>
                  <div><p className="text-2xl font-bold text-white">{selectedReport.totalFiles}</p><p className="text-xs text-gray-400">Files</p></div>
                  <div><p className="text-2xl font-bold text-green-500">{selectedReport.matchedItems}</p><p className="text-xs text-gray-400">Correct</p></div>
                  <div><p className="text-2xl font-bold text-red-500">{selectedReport.missingItems.length}</p><p className="text-xs text-gray-400">Missing</p></div>
                  <div><p className="text-2xl font-bold text-yellow-500">{selectedReport.namingIssues.length + selectedReport.unexpectedFolders.length}</p><p className="text-xs text-gray-400">Incorrect</p></div>
                </div>
              </div>

              {/* Issues Overview (compact) */}
              <div className="bg-gray-800/50 rounded-xl p-4">
                <h3 className="text-lg font-semibold text-white mb-3">📋 Issues Overview</h3>
                <div className="space-y-3">
                  <div>
                    <p className="text-red-500 font-semibold">Missing Files:</p>
                    {selectedReport.missingItems.length > 0 ? (
                      <ul className="list-disc list-inside text-sm text-gray-300 ml-2">
                        {selectedReport.missingItems.map((m, i) => <li key={i}>{m.path}</li>)}
                      </ul>
                    ) : <p className="text-green-500 text-sm ml-2">✅ No missing files</p>}
                  </div>
                  <div>
                    <p className="text-yellow-500 font-semibold">Issues:</p>
                    {selectedReport.namingIssues.length > 0 ? (
                      <ul className="list-disc list-inside text-sm text-gray-300 ml-2">
                        {selectedReport.namingIssues.map((n, i) => <li key={i}>{n.found} → rename to {n.expected}</li>)}
                      </ul>
                    ) : <p className="text-green-500 text-sm ml-2">✅ No naming issues</p>}
                  </div>
                  <div>
                    <p className="text-yellow-500 font-semibold">Structure:</p>
                    {selectedReport.unexpectedFolders.length > 0 || selectedReport.missingItems.some(m => m.type === 'folder') ? (
                      <ul className="list-disc list-inside text-sm text-gray-300 ml-2">
                        {selectedReport.missingItems.filter(m => m.type === 'folder').map((m, i) => <li key={i}>❌ {m.path} missing</li>)}
                        {selectedReport.unexpectedFolders.map((f, i) => <li key={i}>⚠ Extra folder: {f.path}</li>)}
                      </ul>
                    ) : <p className="text-green-500 text-sm ml-2">✅ Structure OK</p>}
                  </div>
                  <div>
                    <p className="text-blue-500 font-semibold">Suggestions:</p>
                    {selectedReport.suggestedFixes.length > 0 ? (
                      <ul className="list-disc list-inside text-sm text-gray-300 ml-2">
                        {selectedReport.suggestedFixes.slice(0, 5).map((fix, i) => <li key={i}>{fix.description}</li>)}
                        {selectedReport.suggestedFixes.length > 5 && <li>+ {selectedReport.suggestedFixes.length - 5} more...</li>}
                      </ul>
                    ) : <p className="text-green-500 text-sm ml-2">✅ No suggestions needed</p>}
                  </div>
                </div>
              </div>

              {/* Folder Structure Status (if template used) */}
              {selectedReport.templateUsed && (
                <div className="bg-gray-800/50 rounded-xl p-4">
                  <h3 className="text-lg font-semibold text-white mb-3">📁 Folder Structure Status</h3>
                  <p className="text-green-500 text-sm">✅ Correct items: {selectedReport.matchedItems}</p>
                  <p className="text-red-500 text-sm">❌ Missing: {selectedReport.missingItems.length} item(s)</p>
                  {selectedReport.missingItems.slice(0, 5).map((m, i) => (
                    <div key={i} className="text-red-400 text-xs ml-4">• {m.path}</div>
                  ))}
                  {selectedReport.unexpectedFolders.length > 0 && (
                    <>
                      <p className="text-yellow-500 text-sm mt-2">⚠ Extra folders found (not in template):</p>
                      {selectedReport.unexpectedFolders.map((f, i) => (
                        <div key={i} className="text-yellow-400 text-xs ml-4">• {f.path}</div>
                      ))}
                    </>
                  )}
                </div>
              )}

              {/* Missing Files (detailed) */}
              {selectedReport.missingItems.length > 0 && (
                <div className="bg-gray-800/50 rounded-xl p-4">
                  <h3 className="text-lg font-semibold text-white mb-3">🔴 Missing Files / Folders</h3>
                  <ul className="space-y-1">
                    {selectedReport.missingItems.map((m, i) => (
                      <li key={i} className="text-red-400 text-sm font-mono">❌ {m.path}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Incorrect / Violating Files (detailed) */}
              {(selectedReport.namingIssues.length > 0 || selectedReport.unexpectedFolders.length > 0) && (
                <div className="bg-gray-800/50 rounded-xl p-4">
                  <h3 className="text-lg font-semibold text-white mb-3">🟡 Incorrect / Violating Files</h3>
                  {selectedReport.namingIssues.length > 0 && (
                    <div className="mb-3">
                      <p className="text-yellow-500 text-sm font-semibold">Naming Issues:</p>
                      <ul className="space-y-1">
                        {selectedReport.namingIssues.map((n, i) => (
                          <li key={i} className="text-yellow-400 text-sm">{n.found} → should be {n.expected}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {selectedReport.unexpectedFolders.length > 0 && (
                    <div>
                      <p className="text-yellow-500 text-sm font-semibold">Wrong Location / Extra Items:</p>
                      <ul className="space-y-1">
                        {selectedReport.unexpectedFolders.map((f, i) => (
                          <li key={i} className="text-yellow-400 text-sm">📁 {f.path} → not expected in template</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Suggested Fix Actions */}
              {selectedReport.suggestedFixes.length > 0 && (
                <div className="bg-gray-800/50 rounded-xl p-4">
                  <h3 className="text-lg font-semibold text-white mb-3">🔧 Suggested Fix Actions</h3>
                  <ul className="space-y-2">
                    {selectedReport.suggestedFixes.map((fix, i) => (
                      <li key={i} className="text-sm text-gray-300">
                        {fix.type === 'rename' && `✏️ ${fix.description}`}
                        {fix.type === 'create' && `📄 ${fix.description}`}
                        {fix.type === 'move' && `📦 ${fix.description}`}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Compliance Breakdown */}
              <div className="bg-gray-800/50 rounded-xl p-4">
                <h3 className="text-lg font-semibold text-white mb-3">📊 Compliance Breakdown</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div><p className="text-gray-500">Folder Structure</p><div className="w-full bg-gray-700 rounded-full h-2"><div className="bg-blue-500 h-2 rounded-full" style={{ width: `${selectedReport.folderStructureScore}%` }}></div></div><p className="text-right text-sm">{selectedReport.folderStructureScore}%</p></div>
                  <div><p className="text-gray-500">File Completeness</p><div className="w-full bg-gray-700 rounded-full h-2"><div className="bg-blue-500 h-2 rounded-full" style={{ width: `${selectedReport.fileCompletenessScore}%` }}></div></div><p className="text-right text-sm">{selectedReport.fileCompletenessScore}%</p></div>
                  <div><p className="text-gray-500">Naming Convention</p><div className="w-full bg-gray-700 rounded-full h-2"><div className="bg-blue-500 h-2 rounded-full" style={{ width: `${selectedReport.namingConventionScore}%` }}></div></div><p className="text-right text-sm">{selectedReport.namingConventionScore}%</p></div>
                  <div><p className="text-gray-500">Rule Compliance</p><div className="w-full bg-gray-700 rounded-full h-2"><div className="bg-blue-500 h-2 rounded-full" style={{ width: `${selectedReport.ruleComplianceScore}%` }}></div></div><p className="text-right text-sm">{selectedReport.ruleComplianceScore}%</p></div>
                </div>
              </div>

              {/* File Type Breakdown */}
              <div className="bg-gray-800/50 rounded-xl p-4">
                <h3 className="text-lg font-semibold text-white mb-3">📁 File Type Breakdown</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {selectedReport.fileTypeStats.map((stat, i) => (
                    <div key={i} className="bg-gray-700/50 rounded-lg p-2 text-center">
                      <p className="text-xl font-bold text-white">{stat.count}</p>
                      <p className="text-xs text-gray-400">Files</p>
                      <p className="text-sm text-blue-400">{stat.sizeMB.toFixed(1)} MB</p>
                      <p className="text-xs text-gray-500 mt-1">{stat.category}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}