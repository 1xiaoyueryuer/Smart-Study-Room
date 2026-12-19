import { computed, ref } from 'vue'

export function useUserImport({
  emit, userImportTemplate, previewUserImport, confirmUserImport,
  operationReason, validatePassword,
  documentRef = globalThis.document, urlApi = URL, setTimeoutFn = setTimeout
}) {
  const file = ref(null)
  const preview = ref(null)
  const previewing = ref(false)
  const confirming = ref(false)
  const downloading = ref(false)
  const initialPassword = ref('')
  const reason = ref('')
  const error = ref('')
  const conflictRows = ref([])
  const result = ref(null)
  const unknownResult = ref(false)
  const busy = computed(() => previewing.value || confirming.value)
  const canConfirm = computed(() => !!file.value && !!preview.value && preview.value.total > 0 && preview.value.invalid_count === 0 && !busy.value && !unknownResult.value && !result.value)

  function selectFile(event) {
    if (busy.value) return
    const selected = event.target.files?.[0] || null
    preview.value = null
    result.value = null
    conflictRows.value = []
    error.value = ''
    initialPassword.value = ''
    unknownResult.value = false
    if (selected && selected.size > 1024 * 1024) {
      file.value = null
      event.target.value = ''
      error.value = 'CSV文件不能超过1MiB'
      return
    }
    file.value = selected
  }

  async function downloadTemplate() {
    if (downloading.value) return
    downloading.value = true
    error.value = ''
    try {
      const blob = await userImportTemplate()
      const url = urlApi.createObjectURL(blob)
      const link = documentRef.createElement('a')
      link.href = url
      link.download = 'campus-users-template.csv'
      documentRef.body.append(link)
      link.click()
      link.remove()
      setTimeoutFn(() => urlApi.revokeObjectURL(url), 0)
    } catch (failure) {
      error.value = `模板下载失败：${failure.message}`
    } finally {
      downloading.value = false
    }
  }

  async function inspectFile() {
    if (!file.value || busy.value) return
    previewing.value = true
    preview.value = null
    error.value = ''
    conflictRows.value = []
    result.value = null
    initialPassword.value = ''
    unknownResult.value = false
    try {
      const response = await previewUserImport(file.value)
      preview.value = response.data
    } catch (failure) {
      error.value = failure.message
    } finally {
      previewing.value = false
    }
  }

  async function confirmImport() {
    if (!canConfirm.value) return
    error.value = ''
    conflictRows.value = []
    let password, operation
    try {
      password = validatePassword(initialPassword.value)
      operation = operationReason(reason.value)
    } catch (failure) {
      error.value = failure.message
      return
    }
    confirming.value = true
    try {
      const response = await confirmUserImport(file.value, preview.value.file_sha256, password, operation)
      result.value = response.data
      preview.value = null
      emit('imported', response.data)
    } catch (failure) {
      if (failure.status === null) {
        unknownResult.value = true
        error.value = '连接中断或请求超时，导入结果尚未确认。请刷新账号列表核对后重新预检，系统不会自动重发。'
      } else {
        error.value = failure.message
      }
      conflictRows.value = failure.details?.rows || []
      preview.value = null
    } finally {
      initialPassword.value = ''
      confirming.value = false
    }
  }

  return {
    file, preview, previewing, confirming, downloading, initialPassword, reason, error,
    conflictRows, result, unknownResult, busy, canConfirm,
    selectFile, downloadTemplate, inspectFile, confirmImport
  }
}
