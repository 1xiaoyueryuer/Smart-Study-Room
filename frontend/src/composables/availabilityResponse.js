import { minuteValue } from './bookingPolicy.js'
import { windowKey } from './availabilitySelection.js'

export function validAvailabilityResponse(query, value) {
  return Boolean(value) &&
    value.room?.id === query.roomId &&
    value.date === query.date &&
    value.strategy === query.strategy &&
    value.required_minutes === query.requiredMinutes &&
    value.learning_minutes === query.learningMinutes &&
    value.start_time === query.startTime &&
    value.campus_zone === 'Asia/Shanghai' &&
    Boolean(value.server_now) &&
    Boolean(value.computed_at) &&
    Array.isArray(value.seats) &&
    Array.isArray(value.results) &&
    !value.seats.some(seat => !Array.isArray(seat.available_windows) || !Array.isArray(seat.all_windows) || !Array.isArray(seat.matching_windows))
}

export function availabilityWindowsConsistent(query, value) {
  const windows = value.seats.flatMap(seat => seat.matching_windows)
  const keys = new Set(windows.map(windowKey))
  const byKey = new Map(windows.map(window => [windowKey(window), window]))
  const invalidResults = value.results.some(window =>
    !keys.has(windowKey(window)) ||
    ['duration_minutes', 'wait_minutes', 'seat_no', 'row_no', 'col_no', 'suggested_start', 'suggested_end'].some(key => window[key] !== byKey.get(windowKey(window))[key])
  )
  const invalidSeats = value.seats.some(seat =>
    seat.all_windows.some(window =>
      window.seat_id !== seat.id ||
      window.room_id !== query.roomId ||
      minuteValue(window.available_end, true) - minuteValue(window.available_start) !== window.duration_minutes ||
      !Number.isInteger(window.wait_minutes) ||
      window.wait_minutes < 0
    ) ||
    seat.matching_windows.some(window =>
      window.seat_id !== seat.id ||
      window.room_id !== query.roomId ||
      window.duration_minutes < query.learningMinutes ||
      minuteValue(window.suggested_start) < minuteValue(query.startTime) ||
      minuteValue(window.suggested_end, true) - minuteValue(window.suggested_start) !== query.learningMinutes ||
      minuteValue(window.suggested_end, true) > minuteValue(window.available_end, true)
    )
  )
  return !(windows.length !== value.results.length || keys.size !== windows.length || invalidResults || invalidSeats)
}
