import { ref } from 'vue'

export function useLanCopy({ message, getNavigator, getDocument, setTimeoutFn }) {
  const copied = ref('')
  async function copy(text) {
    if (!text) return
    try {
      await getNavigator().clipboard.writeText(text)
    } catch {
      const documentRef = getDocument()
      const area = documentRef.createElement('textarea')
      area.value = text
      area.style.position = 'fixed'
      area.style.opacity = '0'
      documentRef.body.appendChild(area)
      area.select()
      documentRef.execCommand('copy')
      area.remove()
    }
    copied.value = text
    message.success('接入地址已复制')
    setTimeoutFn(() => { if (copied.value === text) copied.value = '' }, 2000)
  }
  return { copied, copy }
}
