const campusDateTime = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
})

export function campusDateTimeMillis(value) {
  if (typeof value !== 'string' || !value.trim()) return NaN
  const input = value.trim()
  // Backend timestamps without an explicit offset are campus-local values.
  const campusLocal = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(input)
  return Date.parse(campusLocal ? `${input.replace(' ', 'T')}+08:00` : input)
}

export function formatCampusDateTime(value) {
  const millis = campusDateTimeMillis(value)
  if (!Number.isFinite(millis)) return '—'
  const parts = Object.fromEntries(campusDateTime.formatToParts(millis).map(part => [part.type, part.value]))
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`
}
