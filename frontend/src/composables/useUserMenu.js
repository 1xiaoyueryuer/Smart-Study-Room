import { ref } from 'vue'

export function useUserMenu({ emit, getMenuRef }) {
  const userMenuOpen = ref(false)
  function navigate(index) {
    userMenuOpen.value = false
    emit('navigate', index)
  }
  function logout() {
    userMenuOpen.value = false
    emit('logout')
  }
  function onDocumentClick(event) {
    if (userMenuOpen.value && getMenuRef() && !getMenuRef().contains(event.target)) userMenuOpen.value = false
  }
  function onKeydown(event) {
    if (event.key === 'Escape' && userMenuOpen.value) userMenuOpen.value = false
  }
  function close() { userMenuOpen.value = false }
  return { userMenuOpen, navigate, logout, onDocumentClick, onKeydown, close }
}
