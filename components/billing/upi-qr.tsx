'use client'

import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

export function UpiQr({ uri }: { uri: string }) {
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    if (!uri) return
    let cancelled = false
    QRCode.toDataURL(uri, { margin: 1, width: 160 })
      .then((url) => {
        if (!cancelled) setSrc(url)
      })
      .catch(() => {
        if (!cancelled) setSrc(null)
      })
    return () => {
      cancelled = true
    }
  }, [uri])

  if (!src) return null

  return (
    <img
      src={src}
      alt="Scan to pay with UPI"
      width={160}
      height={160}
      className="h-28 w-28"
    />
  )
}
