import { ref } from 'vue'

export function useSeatCodePanel({
  props, emit, getSeatCode, getSeatCodePng, createSeatCode, rotateSeatCode, updateSeatCode,
  operationReason, urlApi = URL
}) {
  const metadata = ref(null), loading = ref(false), saving = ref(false), error = ref(''), pngError = ref(''), imageUrl = ref(''), imageReady = ref(false), reason = ref(''), notice = ref(''), formError = ref('')
  let sequence = 0, imageSequence = 0, disposed = false

  function releaseImage() { imageReady.value = false; if (imageUrl.value) urlApi.revokeObjectURL(imageUrl.value); imageUrl.value = '' }
  async function loadImage() {
    const ticket = ++imageSequence
    pngError.value = ''; releaseImage()
    try {
      const png = await getSeatCodePng(props.seat.id, metadata.value.version)
      if (!disposed && ticket === imageSequence) imageUrl.value = urlApi.createObjectURL(png)
    } catch (failure) { if (!disposed && ticket === imageSequence) pngError.value = failure.status === 409 ? `${failure.message}。图片与元数据版本不一致，请刷新座位码后重新核对；当前图片不可打印。` : failure.message }
  }
  async function load() {
    const ticket = ++sequence
    loading.value = true; imageSequence++; error.value = ''; releaseImage()
    try {
      const response = await getSeatCode(props.seat.id)
      if (ticket !== sequence || disposed) return
      metadata.value = response.data
      if (metadata.value.configured) await loadImage()
    } catch (failure) { if (ticket === sequence && !disposed) error.value = failure.message }
    finally { if (ticket === sequence && !disposed) loading.value = false }
  }
  async function mutate(action) {
    if (saving.value || loading.value || error.value || !metadata.value) return
    let text
    formError.value = ''
    try { text = operationReason(reason.value) } catch (failure) { formError.value = failure.message; return }
    saving.value = true; emit('busy', true); error.value = ''; notice.value = ''
    try {
      const body = { version: metadata.value.version, reason: text }
      if (action === 'create') await createSeatCode(props.seat.id, body)
      else if (action === 'rotate') await rotateSeatCode(props.seat.id, body)
      else await updateSeatCode(props.seat.id, { ...body, enabled: !metadata.value.enabled })
      reason.value = ''; notice.value = '座位码写入已成功；请以下方读取结果核对当前状态。'
      await load()
    } catch (failure) { error.value = failure.status === 409 ? `${failure.message}。请刷新当前码状态后核对重试，理由已保留。` : failure.message }
    finally { saving.value = false; emit('busy', false) }
  }
  function dispose() { disposed = true; sequence++; imageSequence++; releaseImage() }

  return {
    metadata, loading, saving, error, pngError, imageUrl, imageReady, reason, notice, formError,
    releaseImage, loadImage, load, mutate, dispose
  }
}
