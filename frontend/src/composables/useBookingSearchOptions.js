import { minuteValue, normalizeStartTime, parseLearningDuration } from './bookingPolicy.js'

export function useBookingSearchOptions({ searchStart, durationInput }) {
  const timePart = value => String(value).padStart(2, '0')
  const openingHour = 8, lastStartHour = 22
  const hourOptions = Array.from({ length: lastStartHour - openingHour + 1 }, (_, index) => timePart(index + openingHour))
  const minuteOptions = Array.from({ length: 60 }, (_, index) => timePart(index))
  const minLearningDuration = 30
  const maxDurationHours = lastStartHour - openingHour
  const maxLearningDuration = maxDurationHours * 60
  const durationHourOptions = Array.from({ length: maxDurationHours + 1 }, (_, index) => timePart(index))
  const lastDurationHour = timePart(maxDurationHours)

  function normalizeStartValue(value) { searchStart.value = value }
  function normalizeDurationValue(value) { durationInput.value = value }
  function validateSearchCriteria() {
    const startTime = normalizeStartTime(searchStart.value)
    const startMinute = minuteValue(startTime)
    if (startMinute < openingHour * 60 || startMinute > lastStartHour * 60) throw new Error('开始时间须在08:00—22:00之间')
    const learningMinutes = parseLearningDuration(durationInput.value, minLearningDuration, maxLearningDuration)
    return { startTime, learningMinutes }
  }

  return {
    hourOptions,
    minuteOptions,
    minLearningDuration,
    maxLearningDuration,
    durationHourOptions,
    lastDurationHour,
    normalizeStartValue,
    normalizeDurationValue,
    validateSearchCriteria
  }
}
