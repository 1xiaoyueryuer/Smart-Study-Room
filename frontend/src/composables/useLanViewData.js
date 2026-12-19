import { computed, ref } from 'vue'
import { START_TIMES, END_TIMES, defaultBoardWindow, adjustEnd } from './lanBoard.js'
import { usePagination } from './usePagination.js'

export function useLanViewData({
  getLanInfo,
  listLanDevices,
  getLanBoard,
  getLanQr,
  getBookingPolicy,
  setIntervalFn,
  clearIntervalFn,
  createObjectUrl,
  revokeObjectUrl
}) {
  const info = ref(null)
  const devices = ref([])
  const board = ref(null)
  const policy = ref(null)
  const dates = ref([])
  const boardWindow = ref({ date: '', start: '14:00', end: '16:00' })
  const boardRooms = computed(() => board.value?.rooms || [])
  const { page: devicePage, pages: devicePages, pageItems: deviceItems } = usePagination(devices, null)
  const { page: roomPage, pages: roomPages, pageItems: roomItems } = usePagination(boardRooms, null)
  const infoError = ref('')
  const devicesError = ref('')
  const boardError = ref('')
  const qrUrl = ref('')
  const qrError = ref('')
  const infoLoading = ref(false)
  const devicesLoading = ref(false)
  const boardLoading = ref(false)
  let devicesTimer = null
  let boardTimer = null
  let infoTimer = null

  const startOptions = START_TIMES.map((time) => ({ label: time, value: time }))
  const endOptions = computed(() => END_TIMES
    .filter((time) => time > boardWindow.value.start)
    .map((time) => ({ label: time, value: time })))
  const dateChips = computed(() => dates.value.map((date, index) => ({
    date,
    label: index === 0 ? '今天' : index === 1 ? '明天' : index === 2 ? '后天' : date
  })))

  function campusDateLabel(date) {
    const index = dates.value.indexOf(date)
    if (index === 0) return `今天 ${date}`
    if (index === 1) return `明天 ${date}`
    if (index === 2) return `后天 ${date}`
    return date
  }

  async function loadPolicy() {
    try {
      const response = await getBookingPolicy()
      policy.value = response.data
      dates.value = response.data?.dates || []
      if (!boardWindow.value.date) boardWindow.value = defaultBoardWindow(response.data?.server_now, dates.value)
    } catch { /* 日期选项读取失败时仍可用看板默认窗口 */ }
  }

  async function loadInfo() {
    infoLoading.value = true
    try {
      const response = await getLanInfo()
      info.value = response.data
      infoError.value = ''
      if (response.data?.primary_url) await loadQr()
    } catch (failure) {
      infoError.value = failure.message || '局域网接入信息读取失败'
    } finally {
      infoLoading.value = false
    }
  }

  async function loadQr() {
    if (qrUrl.value) return
    try {
      const blob = await getLanQr()
      if (!(blob instanceof Blob)) throw new Error('二维码响应格式错误')
      qrUrl.value = createObjectUrl(blob)
      qrError.value = ''
    } catch (failure) {
      qrError.value = failure.message || '二维码生成失败'
    }
  }

  async function loadDevices() {
    devicesLoading.value = true
    try {
      const response = await listLanDevices()
      devices.value = response.data?.devices || []
      devicesError.value = ''
    } catch (failure) {
      devicesError.value = failure.message || '在线设备读取失败'
    } finally {
      devicesLoading.value = false
    }
  }

  async function loadBoard() {
    if (!boardWindow.value.date || !boardWindow.value.start || !boardWindow.value.end) return
    boardLoading.value = true
    try {
      const response = await getLanBoard(boardWindow.value.date, boardWindow.value.start, boardWindow.value.end)
      board.value = response.data
      boardError.value = ''
    } catch (failure) {
      boardError.value = failure.message || '共享看板读取失败'
    } finally {
      boardLoading.value = false
    }
  }

  function pickDate(date) {
    boardWindow.value.date = date
    loadBoard()
  }

  function changeStart(start) {
    boardWindow.value.start = start
    boardWindow.value.end = adjustEnd(start, boardWindow.value.end)
    loadBoard()
  }

  function changeEnd(end) {
    boardWindow.value.end = end
    loadBoard()
  }

  async function mount() {
    await loadPolicy()
    await Promise.all([loadInfo(), loadDevices(), loadBoard()])
    devicesTimer = setIntervalFn(loadDevices, 10000)
    boardTimer = setIntervalFn(loadBoard, 10000)
    infoTimer = setIntervalFn(loadInfo, 30000)
  }

  function dispose() {
    clearIntervalFn(devicesTimer)
    clearIntervalFn(boardTimer)
    clearIntervalFn(infoTimer)
    if (qrUrl.value) revokeObjectUrl(qrUrl.value)
  }

  return {
    info,
    devices,
    board,
    policy,
    dates,
    boardWindow,
    boardRooms,
    devicePage,
    devicePages,
    deviceItems,
    roomPage,
    roomPages,
    roomItems,
    infoError,
    devicesError,
    boardError,
    qrUrl,
    qrError,
    infoLoading,
    devicesLoading,
    boardLoading,
    startOptions,
    endOptions,
    dateChips,
    campusDateLabel,
    loadPolicy,
    loadInfo,
    loadQr,
    loadDevices,
    loadBoard,
    pickDate,
    changeStart,
    changeEnd,
    mount,
    dispose
  }
}
