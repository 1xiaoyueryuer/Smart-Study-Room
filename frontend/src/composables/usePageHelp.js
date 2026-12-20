import { ref } from 'vue'

export function usePageHelp({ getMedia, getPanel }) {
  const media = getMedia()
  const narrow = ref(media.matches)
  const isHelpOpen = ref(false)
  let changeHandler

  function sync() {
    getPanel()?.close()
    narrow.value = media.matches
  }
  function start() {
    changeHandler = sync
    media.addEventListener('change', changeHandler)
  }
  function stop() {
    media.removeEventListener('change', changeHandler)
    changeHandler = undefined
  }

  return { narrow, isHelpOpen, sync, start, stop }
}
