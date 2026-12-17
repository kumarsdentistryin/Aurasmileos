/**
 * Client-side CSV and Excel export utilities.
 */

export function exportHeaders(data: Record<string, unknown>[]): string[] {
  const headers: string[] = []
  for (const row of data) {
    for (const key of Object.keys(row)) {
      if (!headers.includes(key)) headers.push(key)
    }
  }
  return headers
}

export function formatExportValue(value: unknown): string {
  if (value == null) return ''
  if (value instanceof Date) return value.toISOString()
  if (Array.isArray(value)) return value.map(formatExportValue).join('; ')
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function csvCell(value: unknown): string {
  let str = formatExportValue(value)
  // Prevent spreadsheet formula injection from patient-entered text.
  if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function downloadCSV(data: Record<string, unknown>[], filename: string) {
  if (data.length === 0) return

  const headers = exportHeaders(data)
  const csvRows = [
    headers.map(csvCell).join(','),
    ...data.map((row) => headers.map((h) => csvCell(row[h])).join(',')),
  ]

  const blob = new Blob(['\uFEFF' + csvRows.join('\r\n')], { type: 'text/csv;charset=utf-8;' })
  triggerDownload(blob, `${filename}.csv`)
}

export async function downloadExcel(
  data: Record<string, unknown>[],
  filename: string,
  sheetName = 'Sheet1'
) {
  if (data.length === 0) return

  // Dynamic import to avoid bundling ExcelJS unless needed
  const ExcelJS = (await import('exceljs')).default
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet(sheetName)

  const headers = exportHeaders(data)
  sheet.addRow(headers)

  // Style header row
  const headerRow = sheet.getRow(1)
  headerRow.font = { bold: true }
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE2E8F0' },
  }

  data.forEach((row) => {
    sheet.addRow(headers.map((h) => formatExportValue(row[h])))
  })

  // Auto-width columns
  headers.forEach((_, i) => {
    const col = sheet.getColumn(i + 1)
    let maxLen = headers[i].length
    data.forEach((row) => {
      const len = formatExportValue(row[headers[i]]).length
      if (len > maxLen) maxLen = len
    })
    col.width = Math.min(maxLen + 4, 50)
  })

  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  triggerDownload(blob, `${filename}.xlsx`)
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
