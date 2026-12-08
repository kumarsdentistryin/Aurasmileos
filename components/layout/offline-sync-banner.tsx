'use client'

import { useEffect, useState } from 'react'

export function OfflineSyncBanner() {
  const [count, setCount] = useState(0)

  useEffect(() => {
    const read = () => {
      try {
        const list = JSON.parse(window.localStorage.getItem('aurasmile-pending') || '[]')
        setCount(Array.isArray(list) ? list.length : 0)
      } catch {
        setCount(0)
      }
    }
    read()
    window.addEventListener('aurasmile-pending', read)
    window.addEventListener('online', read)
    return () => {
      window.removeEventListener('aurasmile-pending', read)
      window.removeEventListener('online', read)
    }
  }, [])

  if (count === 0) return null

  return (
    <div className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-950">
      {count} action{count === 1 ? '' : 's'} waiting. They stay on this browser until the clinic network is back.
      <button
        type="button"
        className="ml-3 underline"
        onClick={() => {
          window.localStorage.removeItem('aurasmile-pending')
          setCount(0)
        }}
      >
        Dismiss
      </button>
    </div>
  )
}
