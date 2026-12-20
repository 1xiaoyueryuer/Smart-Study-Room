import { ref } from 'vue'

export function useStudyTips({ documentRef, getRoot, getTrigger }) {
  const open = ref(false)
  let pointerHandler

  function toggle() { open.value = !open.value }
  function close(restore = true) {
    open.value = false
    if (restore) getTrigger()?.focus({ preventScroll: true })
  }
  function outside(event) {
    if (open.value && !getRoot()?.contains(event.target)) close(false)
  }
  function focusOut(event) {
    if (open.value && event.relatedTarget && !getRoot()?.contains(event.relatedTarget)) close(false)
  }
  function start() {
    pointerHandler = outside
    documentRef.addEventListener('pointerdown', pointerHandler)
  }
  function stop() {
    documentRef.removeEventListener('pointerdown', pointerHandler)
    pointerHandler = undefined
  }

  return { open, toggle, close, outside, focusOut, start, stop }
}
