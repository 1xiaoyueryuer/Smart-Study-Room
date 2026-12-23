import { nextTick, ref } from 'vue'

export function useAdminWorkspace({
  route, getOverview, validOverview,
  getRecords, getCorrection, getComplaints, getAppeals
}) {
  const auditMounted = ref(false)
  const recordsMounted = ref(false), violationsMounted = ref(false), correctionMounted = ref(false), correctionOpen = ref(false)
  const reviewsMounted = ref(false)
  const activeTab = ref('rooms')
  const complaintsMounted = ref(false), restrictionsMounted = ref(false), creditRosterMounted = ref(false), appealsMounted = ref(false)
  const roomStats = ref(null), userStats = ref(null)
  const overview = ref(null), overviewError = ref(''), overviewLoading = ref(false)
  let overviewRequest = 0

  function selectTab(key) {
    activeTab.value = key
    if (key === 'records') correctionOpen.value = false
    if (key === 'audit') auditMounted.value = true
    if (key === 'records') recordsMounted.value = true
    if (key === 'violations') violationsMounted.value = true
    if (key === 'reviews') reviewsMounted.value = true
    if (key === 'complaints') {
      complaintsMounted.value = true
      void loadOverview()
    }
    if (key === 'restrictions') restrictionsMounted.value = true
    if (key === 'creditRoster') creditRosterMounted.value = true
    if (key === 'appeals') {
      appealsMounted.value = true
    }
  }

  async function openCorrection(id) {
    activeTab.value = 'records'; recordsMounted.value = true; correctionMounted.value = true; correctionOpen.value = true
    await nextTick(); await getCorrection()?.openReservation(id)
  }
  function closeCorrection() { correctionOpen.value = false }

  async function openAppealReservation(id) {
    selectTab('records')
    await nextTick()
    if (activeTab.value === 'records') await getRecords()?.open(id)
  }

  async function openComplaint(id, eventId) {
    selectTab('complaints')
    await nextTick()
    if (activeTab.value === 'complaints') await getComplaints()?.openDetail(id, eventId)
  }

  function requestedId(value) {
    if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null
    const id = Number(value)
    return Number.isSafeInteger(id) ? id : null
  }

  async function openLinkedRecord() {
    const complaintId = requestedId(route.query.complaint_id)
    const appealId = requestedId(route.query.appeal_id)
    if (complaintId) {
      await openComplaint(complaintId)
    } else if (appealId) {
      selectTab('appeals')
      await nextTick()
      if (activeTab.value === 'appeals' && requestedId(route.query.appeal_id) === appealId) await getAppeals()?.openDetail(appealId)
    }
  }

  async function loadOverview() {
    const request = ++overviewRequest
    overviewLoading.value = true
    overviewError.value = ''
    try {
      const { data } = await getOverview()
      if (request !== overviewRequest) return
      if (!validOverview(data)) throw new Error('概览数据不完整')
      overview.value = data
    } catch (failure) {
      if (request === overviewRequest) overviewError.value = failure.message || '概览读取失败'
    } finally {
      if (request === overviewRequest) overviewLoading.value = false
    }
  }

  function initialize() {
    if (!requestedId(route.query.complaint_id)) void loadOverview()
    void openLinkedRecord()
  }

  function dispose() { overviewRequest++ }

  return {
    activeTab, auditMounted, recordsMounted, violationsMounted, correctionMounted, correctionOpen,
    reviewsMounted, complaintsMounted, restrictionsMounted, creditRosterMounted, appealsMounted,
    roomStats, userStats, overview, overviewError, overviewLoading,
    selectTab, openCorrection, closeCorrection, openAppealReservation, openComplaint,
    openLinkedRecord, loadOverview, initialize, dispose
  }
}
