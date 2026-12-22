import { computed, reactive, ref } from 'vue'

export function useLoginFlow({ router, route, auth, login, updateProfile, changePassword, message }) {
  const loading = ref(false)
  const loginError = ref('')
  const setupVisible = ref(false)
  const setupSaving = ref(false)
  const setupError = ref('')
  const showSetup = computed(() => setupVisible.value || !!auth.user?.must_change_password)

  const loginForm = reactive({ username: '202600001', password: '123456' })
  const setupForm = reactive({ current_password: '', phone: '', email: '', new_password: '', confirm_password: '' })

  async function onLogin() {
    if (loading.value) return
    if (!loginForm.username || !loginForm.password) {
      message.warning('请输入学号与密码')
      return
    }
    loginError.value = ''
    loading.value = true
    try {
      const resp = await login(loginForm)
      auth.setLogin(resp.data)
      if (resp.data.user?.must_change_password) {
        setupForm.current_password = loginForm.password
        setupForm.phone = resp.data.user.phone || ''
        setupForm.email = resp.data.user.email || ''
        setupVisible.value = true
        setupError.value = ''
        message.warning('初次使用请先设置联系电话并修改登录密码')
        return
      }
      message.success('登录成功')
      router.push(route.query.redirect || '/')
    } catch (error) {
      loginError.value = error.message
    } finally {
      loading.value = false
    }
  }

  function cancelSetup() {
    auth.logout()
    setupVisible.value = false
    setupError.value = ''
    router.replace('/login')
  }

  async function onFirstSetup() {
    if (setupSaving.value) return
    setupError.value = ''
    const current = setupForm.current_password
    const phone = setupForm.phone.trim()
    const newPassword = setupForm.new_password
    const confirm = setupForm.confirm_password
    if (!current) { setupError.value = '请输入当前密码'; return }
    if (!phone) { setupError.value = '联系电话必填'; return }
    if (phone.length > 30) { setupError.value = '联系电话不超过30个字符'; return }
    if (newPassword.length < 6 || newPassword.length > 64) { setupError.value = '新密码须为6至64个字符'; return }
    if (newPassword !== confirm) { setupError.value = '两次输入的新密码不一致'; return }
    if (newPassword === current) { setupError.value = '新密码不能与当前密码相同'; return }
    setupSaving.value = true
    try {
      await updateProfile({ phone, email: setupForm.email.trim() })
      const resp = await changePassword({ current_password: current, new_password: newPassword })
      auth.setUser({ ...resp.data, must_change_password: false })
      setupVisible.value = false
      message.success('设置完成，正在进入系统')
      router.push(route.query.redirect || auth.roleHomePath)
    } catch (error) {
      setupError.value = error.message
    } finally {
      setupSaving.value = false
    }
  }

  return {
    loading,
    loginError,
    setupError,
    showSetup,
    loginForm,
    setupForm,
    setupSaving,
    onLogin,
    cancelSetup,
    onFirstSetup
  }
}
