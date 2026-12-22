import { computed, ref } from 'vue'

export function useCheckinFlow({
  props, insecureContext, getReservation, checkinReservation, createSeatScanner, checkinDeadlineOf
}) {
  const reservation = ref(null), loading = ref(false), detailError = ref(''), scanError = ref(''), scanNotice = ref(''), uncertainResult = ref(false), accepted = ref(false), success = ref(false), submitting = ref(false), decoding = ref(false), cameraActive = ref(false), video = ref(null)
  const checkinAvailable = computed(() => reservation.value?.allowed_actions?.includes('checkin'))
  const canCheckin = computed(() => !loading.value && !detailError.value && !accepted.value &&
    !uncertainResult.value && checkinAvailable.value)
  const needsResultCheck = computed(() => uncertainResult.value || (accepted.value && !success.value && !!scanNotice.value))
  const deadline = computed(() => checkinDeadlineOf(reservation.value))
  const checkinStatus = computed(() => {
    const row = reservation.value
    if (!row || checkinAvailable.value) return ''
    switch (row.status) {
      case 'pending': return row.allowed_actions?.includes('cancel') ? `${row.start_time} 开始签到` : '当前无法签到'
      case 'unused_ended': return row.termination_reason === 'no_show' ? '已错过签到，预约已结束' : '预约已结束'
      case 'checked_in': return '已签到，可以开始自习'
      case 'completed': return '本次自习已结束'
      case 'cancelled': return '预约已取消'
      default: return '当前无法签到'
    }
  })
  let loadSequence = 0, reservationScope = 0, disposed = false
  const scanner = createSeatScanner({ onCode: submitCode, onError: text => { scanError.value = text }, onCamera: active => { cameraActive.value = active } })

  async function load() {
    if (disposed) return
    const ticket = ++loadSequence, scope = reservationScope, reservationId = props.id
    loading.value = true; detailError.value = ''
    try {
      const result = await getReservation(reservationId)
      if (ticket === loadSequence && scope === reservationScope && !disposed) {
        reservation.value = result.data
        const status = reservation.value?.status
        const usageConfirmed = ['checked_in', 'completed'].includes(status) && !!reservation.value?.usage_record?.checkin_at
        const endedWithoutSignIn = ['unused_ended', 'cancelled'].includes(status)
        if (usageConfirmed) scanError.value = ''
        if (uncertainResult.value) {
          if (usageConfirmed || endedWithoutSignIn) {
            scanError.value = ''
            uncertainResult.value = false
          } else if (status === 'pending' && checkinAvailable.value) {
            scanError.value = ''
            scanNotice.value = '还未签到，可以重新扫码或选择图片。'
            uncertainResult.value = false
          }
        }
        if (accepted.value) {
          success.value = usageConfirmed
          scanNotice.value = endedWithoutSignIn || usageConfirmed
            ? '' : '签到已提交，暂时还查不到结果。'
        }
      }
    } catch (error) {
      if (ticket === loadSequence && scope === reservationScope && !disposed) {
        detailError.value = error.message
        if (accepted.value && !success.value) scanNotice.value = '签到已提交，暂时还查不到结果。'
      }
    } finally { if (ticket === loadSequence && scope === reservationScope && !disposed) loading.value = false }
  }

  async function submitCode(code) {
    if (!canCheckin.value || submitting.value || disposed) return
    const reservationId = props.id, scope = reservationScope
    const current = () => !disposed && scope === reservationScope && reservationId === props.id
    submitting.value = true; success.value = false; accepted.value = false; scanError.value = ''; scanNotice.value = ''; uncertainResult.value = false
    try {
      await checkinReservation(reservationId, code)
      if (current()) accepted.value = true
    } catch (error) {
      if (!current()) return
      uncertainResult.value = error.status == null || error.status === 408 || error.status >= 500
      if (uncertainResult.value) {
        scanError.value = '签到结果尚未确认。'
      } else if (error.details?.termination_reason === 'no_show') {
        scanError.value = '已超过签到期限，预约已结束。'
      } else if (error.message === '码已失效或不属于本预约座位') {
        scanError.value = '这个二维码已失效或不属于你的座位。请扫描预约座位上的二维码。'
      } else if (error.message === '签到窗口为预约开始至开始后15分钟之前' || error.message?.endsWith('请刷新记录')) {
        scanError.value = '本次签到未完成。'
      } else {
        scanError.value = error.message || '签到未完成，请再试一次。'
      }
    } finally {
      if (current()) {
        scanner.stop()
        await load()
        if (current()) {
          submitting.value = false
        }
      }
    }
  }

  async function upload(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !canCheckin.value || submitting.value || decoding.value) return
    const scope = reservationScope
    decoding.value = true; scanError.value = ''; scanNotice.value = ''; success.value = false
    try { await scanner.file(file) } finally { if (!disposed && scope === reservationScope) decoding.value = false }
  }

  async function startCamera() {
    if (insecureContext || !canCheckin.value || submitting.value || decoding.value || cameraActive.value) return
    scanError.value = ''; scanNotice.value = ''; success.value = false
    await scanner.camera(video.value)
  }

  function refresh() { scanner.stop(); return load() }

  function reset() {
    reservationScope++
    uncertainResult.value = false
    accepted.value = false
    scanner.stop()
    submitting.value = false
    decoding.value = false
    reservation.value = null
    scanError.value = ''
    scanNotice.value = ''
    success.value = false
    void load()
  }

  function dispose() {
    disposed = true
    loadSequence++
    scanner.stop()
  }

  return {
    reservation, loading, detailError, scanError, scanNotice, uncertainResult, accepted, success,
    submitting, decoding, cameraActive, video, checkinAvailable, canCheckin, needsResultCheck,
    deadline, checkinStatus, scanner, load, submitCode, upload, startCamera, refresh, reset, dispose
  }
}
