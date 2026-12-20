import { ref } from 'vue'

export function useProtectedAttachment({
  props, getComplaintAttachment, getUrlApi, newAbortController, getDocument
}) {
  const url = ref(''), loading = ref(false), error = ref(''), previewOpen = ref(false)
  const previewUrl = ref(''), previewLoading = ref(false), previewError = ref('')
  let sequence = 0, alive = true
  let previewRequest

  function release() { if (url.value) getUrlApi().revokeObjectURL(url.value); url.value = '' }
  function releasePreview() {
    previewRequest?.abort()
    previewRequest = undefined
    if (previewUrl.value) getUrlApi().revokeObjectURL(previewUrl.value)
    previewUrl.value = ''
    previewLoading.value = false
    previewError.value = ''
  }
  async function loadFullImage() {
    releasePreview()
    if (!props.source.loadPreview) return
    const controller = newAbortController()
    previewRequest = controller
    previewLoading.value = true
    try {
      const blob = await props.source.loadPreview(props.source.attachment.id, controller.signal)
      if (previewRequest === controller) previewUrl.value = getUrlApi().createObjectURL(blob)
    } catch {
      if (previewRequest === controller) previewError.value = '大图暂时无法显示'
    } finally {
      if (previewRequest === controller) previewLoading.value = false
    }
  }
  async function load() {
    const ticket = ++sequence
    loading.value = true; error.value = ''; previewOpen.value = false; release()
    releasePreview()
    try { const blob = await (props.source.loadContent || getComplaintAttachment)(props.source.attachment.id); if (alive && ticket === sequence) url.value = getUrlApi().createObjectURL(blob) }
    catch (failure) { if (alive && ticket === sequence) error.value = failure.message }
    finally { if (alive && ticket === sequence) loading.value = false }
  }
  async function download() {
    if (!url.value) await load()
    if (!url.value || !alive) return
    const documentRef = getDocument()
    const link = documentRef.createElement('a'); link.href = url.value; link.download = props.source.attachment.display_name; documentRef.body.append(link); link.click(); link.remove()
  }
  function dispose() { alive = false; sequence++; releasePreview(); release() }

  return {
    url, loading, error, previewOpen, previewUrl, previewLoading, previewError,
    release, releasePreview, loadFullImage, load, download, dispose
  }
}
