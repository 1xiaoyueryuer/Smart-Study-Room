import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'

export function useEvidenceThumbnails({ props, emit, getInput, urlApi, blobClass }) {
  const replacement = shallowRef(null)
  const previewKey = ref(null)
  const thumbnails = shallowRef(new Map())
  const previewIndex = computed(() => props.items.findIndex(item => item.key === previewKey.value))
  const previewUrl = computed(() => thumbnails.value.get(previewKey.value)?.url)
  const statuses = {
    queued: '上传中',
    uploading: '上传中',
    uploaded: '已上传',
    error: '上传失败',
    expired: '已失效'
  }

  watch(() => props.items.map(({ key, file, validated }) => ({ key, file, validated })), entries => {
    const previous = thumbnails.value
    const next = new Map()
    for (const { key, file, validated } of entries) {
      if (!validated || typeof blobClass === 'undefined' || !(file instanceof blobClass)) continue
      const existing = previous.get(key)
      next.set(key, existing?.file === file ? existing : { file, url: urlApi.createObjectURL(file) })
    }
    for (const [key, image] of previous) {
      if (next.get(key) !== image) urlApi.revokeObjectURL(image.url)
    }
    thumbnails.value = next
    if (!next.has(previewKey.value)) previewKey.value = null
  }, { immediate: true })

  onBeforeUnmount(() => {
    for (const image of thumbnails.value.values()) urlApi.revokeObjectURL(image.url)
  })

  function openPicker(item = null) {
    replacement.value = item
    const input = getInput()
    input.multiple = !item
    input.click()
  }
  function select(event) {
    emit('select', event, replacement.value)
    replacement.value = null
  }
  function replaceOrRetry(item) {
    if (item.phase === 'expired' || (item.phase === 'error' && item.validated && !item.error)) {
      emit('retry', item)
      return
    }
    openPicker(item)
  }

  return {
    replacement, previewKey, thumbnails, previewIndex, previewUrl, statuses,
    openPicker, select, replaceOrRetry
  }
}
