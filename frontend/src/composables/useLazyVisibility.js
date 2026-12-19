import { ref } from 'vue'

export function useLazyVisibility({ preview, createObserver }) {
  const visible = ref(Boolean(preview))
  let observer

  function start() {
    if (preview) return
    observer = createObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      visible.value = true
      observer?.disconnect()
      observer = undefined
    })
    if (!observer) {
      visible.value = true
      return
    }
    observer.observe()
  }
  function stop() {
    observer?.disconnect()
    observer = undefined
  }

  return { visible, start, stop }
}
