import { computed, ref } from 'vue'
import { MISSING_LOCATION, locationValue, locationOptions, bookingZone, findRoomInZone } from './bookingLocation.js'

export function useBookingLocation({
  route,
  policy,
  submitting,
  getRooms,
  isAlive,
  getSeatQuery,
  onRoomChange
}) {
  const rooms = ref([])
  const roomsLoading = ref(false)
  const roomsError = ref('')
  const zoneNotice = ref('')
  const roomId = ref(null)
  const date = ref('')
  let roomsLoaded = false
  let roomsRequest = 0

  function floorLabel(value) { if (!value) return ''; return /^[0-9]+$/.test(String(value)) ? `${value}层` : String(value) }
  function zoneLabel(room) {
    const zone = bookingZone(room)
    return zone ? `${zone}区` : (room?.name || '区域')
  }
  const selectedBuilding = ref('')
  const selectedFloor = ref('')
  const buildingOptions = computed(() => {
    const options = locationOptions(rooms.value, 'building', '楼栋未登记', value => value)
    return options.length ? options : [{ value: '', label: '全部空间' }]
  })
  const floorOptions = computed(() => {
    const buildingRooms = rooms.value.filter(room => locationValue(room.building) === selectedBuilding.value)
    return locationOptions(buildingRooms, 'floor', '楼层未登记', floorLabel)
  })
  const zoneRooms = computed(() => rooms.value.filter(room =>
    locationValue(room.building) === selectedBuilding.value && locationValue(room.floor) === selectedFloor.value
  ))
  const zoneOptions = computed(() => zoneRooms.value.map(room => ({
    value: room.id,
    label: locationValue(room.floor) === MISSING_LOCATION ? room.name : zoneLabel(room)
  })))
  const selectedRoom = computed(() => zoneRooms.value.find(item => item.id === roomId.value))

  function selectLocation(zone) {
    zoneNotice.value = ''
    const target = findRoomInZone(rooms.value, zone)
    if (target) {
      selectedBuilding.value = locationValue(target.building)
      selectedFloor.value = locationValue(target.floor)
      setRoom(target.id)
      return
    }

    if (!buildingOptions.value.some(option => option.value === selectedBuilding.value)) selectedBuilding.value = buildingOptions.value[0]?.value ?? ''
    if (!floorOptions.value.some(option => option.value === selectedFloor.value)) selectedFloor.value = floorOptions.value[0]?.value ?? ''
    if (zone !== undefined) {
      const label = typeof zone === 'string' && /^[A-D]$/i.test(zone) ? `${zone.toUpperCase()}区` : '链接中的区域'
      zoneNotice.value = `未找到${label}，请选择其他区域。`
      setRoom(null)
    } else if (!zoneRooms.value.some(room => room.id === roomId.value)) {
      setRoom(zoneRooms.value[0]?.id ?? null)
    }
  }
  function pickBuilding(value) {
    if (submitting.value || selectedBuilding.value === value) return
    selectedBuilding.value = value
    selectedFloor.value = floorOptions.value[0]?.value ?? ''
    const first = zoneRooms.value[0]
    return pickRoom(first?.id ?? null)
  }
  function pickFloor(value) {
    if (submitting.value || selectedFloor.value === value) return
    selectedFloor.value = value
    const first = zoneRooms.value[0]
    return pickRoom(first?.id ?? null)
  }

  function setRoom(id) {
    if (roomId.value === id) return
    roomId.value = id
    onRoomChange?.()
    const seatQuery = getSeatQuery?.()
    if (seatQuery) {
      seatQuery.room.value = null
      seatQuery.seats.value = []
      seatQuery.invalidateQuery()
    }
  }
  function pickRoom(id) {
    if (submitting.value || roomId.value === id) return
    zoneNotice.value = ''
    setRoom(id)
    return getSeatQuery?.()?.refreshSeatMap()
  }
  function pickDate(value) {
    if (submitting.value || date.value === value) return
    date.value = value
    getSeatQuery?.()?.invalidateQuery()
    return getSeatQuery?.()?.refreshSeatMap()
  }
  function dateLabel(value) {
    const today = policy.value?.campus_today
    const index = (policy.value?.dates || []).indexOf(value)
    const weekday = new Date(value + 'T00:00:00Z').getUTCDay()
    const week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][weekday] || ''
    const sub = value ? value.slice(5).replace('-', '/') + ' ' + week : ''
    if (!today) return { top: sub, sub: '' }
    if (value === today) return { top: '今天', sub }
    if (index === 1) return { top: '明天', sub }
    if (index === 2) return { top: '后天', sub }
    return { top: week, sub }
  }
  const dateSelectOptions = computed(() => (policy.value?.dates || []).map(value => {
    const label = dateLabel(value)
    return { value, label: [label.top, label.sub].filter(Boolean).join(' ') }
  }))

  async function loadRooms() {
    const ticket = ++roomsRequest
    roomsLoading.value = true
    roomsError.value = ''
    try {
      const response = await getRooms()
      if (!isAlive() || ticket !== roomsRequest) return
      rooms.value = response.data
      selectLocation(!roomsLoaded || zoneNotice.value ? route.query.zone : undefined)
      roomsLoaded = true
      await getSeatQuery?.()?.refreshSeatMap()
    } catch { if (isAlive() && ticket === roomsRequest) roomsError.value = '暂时无法加载自习室。' }
    finally { if (isAlive() && ticket === roomsRequest) roomsLoading.value = false }
  }

  function dispose() {
    roomsRequest++
  }

  return {
    rooms,
    roomsLoading,
    roomsError,
    zoneNotice,
    selectedBuilding,
    selectedFloor,
    buildingOptions,
    floorOptions,
    zoneRooms,
    zoneOptions,
    selectedRoom,
    roomId,
    date,
    dateSelectOptions,
    dateLabel,
    selectLocation,
    pickBuilding,
    pickFloor,
    setRoom,
    pickRoom,
    pickDate,
    loadRooms,
    isRoomsLoaded: () => roomsLoaded,
    dispose
  }
}
