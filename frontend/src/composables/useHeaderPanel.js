import { computed, ref } from 'vue'

export function useHeaderPanel({ emit, id, activeHeaderPanel, documentRef, ResizeObserverClass, getRoot, getTrigger, getContent }) {
  const height = ref(42)
  const open = computed(() => activeHeaderPanel.value === id)
  let observer

  function close(restore = false) {
    if (!open.value) return
    activeHeaderPanel.value = null
    if (restore) getTrigger()?.focus({ preventScroll: true })
  }
  function toggle() { activeHeaderPanel.value = open.value ? null : id }
  function outside(event) { if (!getRoot()?.contains(event.target)) close() }
  function focusOut(event) { if (event.relatedTarget && !getRoot()?.contains(event.relatedTarget)) close() }
  function start() {
    observer = new ResizeObserverClass(() => { height.value = Math.ceil(getContent().getBoundingClientRect().height) + 2 })
    observer.observe(getContent())
    documentRef.addEventListener('pointerdown', outside)
  }
  function stop() {
    observer?.disconnect()
    documentRef.removeEventListener('pointerdown', outside)
  }

  return { height, open, close, toggle, outside, focusOut, start, stop }
}
