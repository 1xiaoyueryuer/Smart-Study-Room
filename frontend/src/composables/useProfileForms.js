import { ref } from 'vue'

export function useProfileForms({ auth, fetchProfile, updateProfile, changePassword, contactPayload, message }) {
  const contacts = ref({ phone: '', email: '' })
  const profileLoading = ref(false)
  const profileError = ref('')
  const contactError = ref('')
  const contactSuccess = ref('')
  const savingContacts = ref(false)

  async function loadProfile() {
    if (profileLoading.value) return
    profileLoading.value = true
    profileError.value = ''
    try {
      const response = await fetchProfile()
      auth.setUser(response.data)
      contacts.value = { phone: response.data.phone || '', email: response.data.email || '' }
    } catch (failure) {
      profileError.value = failure.message
    } finally {
      profileLoading.value = false
    }
  }

  async function saveContacts() {
    if (savingContacts.value) return
    contactError.value = ''
    contactSuccess.value = ''
    if (!contacts.value.phone.trim()) { contactError.value = '联系电话必填'; return }
    let data
    try { data = contactPayload(contacts.value) }
    catch (failure) { contactError.value = failure.message; return }
    savingContacts.value = true
    try {
      const response = await updateProfile(data)
      auth.setUser(response.data)
      contacts.value = { phone: response.data.phone || '', email: response.data.email || '' }
      contactSuccess.value = '联系方式已保存'
    } catch (failure) {
      contactError.value = failure.message
    } finally {
      savingContacts.value = false
    }
  }

  const passwordDialog = ref(false)
  const passwordSaving = ref(false)
  const passwordError = ref('')
  const passwordForm = ref({ current_password: '', new_password: '', confirm_password: '' })

  function openPassword() {
    passwordForm.value = { current_password: '', new_password: '', confirm_password: '' }
    passwordError.value = ''
    passwordDialog.value = true
  }

  function setPasswordField(field, value) {
    passwordForm.value = { ...passwordForm.value, [field]: value }
  }

  async function savePassword() {
    if (passwordSaving.value) return
    const { current_password, new_password, confirm_password } = passwordForm.value
    if (!current_password) { passwordError.value = '请输入当前密码'; return }
    if (new_password.length < 6 || new_password.length > 64) { passwordError.value = '新密码须为6至64个字符'; return }
    if (new_password !== confirm_password) { passwordError.value = '两次输入的新密码不一致'; return }
    if (new_password === current_password) { passwordError.value = '新密码不能与当前密码相同'; return }
    passwordSaving.value = true
    passwordError.value = ''
    try {
      const response = await changePassword({ current_password, new_password })
      auth.setUser(response.data)
      passwordDialog.value = false
      message.success('登录密码已修改')
    } catch (failure) {
      passwordError.value = failure.message
    } finally {
      passwordSaving.value = false
    }
  }

  return {
    contacts, profileLoading, profileError, contactError, contactSuccess, savingContacts,
    passwordDialog, passwordSaving, passwordError, passwordForm,
    loadProfile, saveContacts, openPassword, setPasswordField, savePassword
  }
}
