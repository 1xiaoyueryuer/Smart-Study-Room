import { computed, ref, watch } from 'vue'

export function useProfileAvatar({ auth, avatarStore, getInput, fileReaderFactory = () => new FileReader() }) {
  const avatarError = ref('')
  const avatarInitial = computed(() => (auth.user?.real_name || '?').slice(0, 1))
  watch(() => auth.user?.id, () => avatarStore.load(), { immediate: true })

  function pickAvatar() {
    avatarError.value = ''
    getInput()?.click()
  }
  function onAvatarFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { avatarError.value = '请选择 PNG、JPEG 或 WebP 图片'; return }
    if (file.size > 2 * 1024 * 1024) { avatarError.value = '头像不能超过 2MB'; return }
    const reader = fileReaderFactory()
    reader.onload = () => {
      const value = String(reader.result || '')
      if (!value.startsWith('data:image/')) { avatarError.value = '图片读取失败'; return }
      avatarStore.setAvatar(value)
    }
    reader.onerror = () => { avatarError.value = '图片读取失败' }
    reader.readAsDataURL(file)
  }
  function resetAvatar() {
    avatarStore.reset()
    avatarError.value = ''
  }

  return { avatarError, avatarInitial, pickAvatar, onAvatarFile, resetAvatar }
}
