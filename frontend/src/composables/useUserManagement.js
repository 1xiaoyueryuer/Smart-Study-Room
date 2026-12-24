import { computed, ref } from 'vue'
import { useTableSort } from './useTableSort.js'

export function useUserManagement({
  emit, auth, ROLE_LABELS, createUser, updateUser, listUsers, setUserStatus,
  userPayload, message, promptDialog, usePagination
}) {
  const users = ref([])
  const userSearch = ref('')
  const matchingUsers = computed(() => {
    const term = userSearch.value.trim().toLowerCase()
    if (!term) return users.value
    return users.value.filter(user => [user.real_name, user.campus_id, user.username]
      .some(value => String(value ?? '').toLowerCase().includes(term)))
  })
  const userColumns = [
    { key: 'campus_id', label: '校园账号', value: user => user.campus_id || user.username },
    { key: 'real_name', label: '姓名' },
    { key: 'role', label: '角色', value: user => ROLE_LABELS[user.role] },
    { key: 'contacts', label: '联系方式', sortBy: '电话，未填写电话时按邮箱', value: user => user.phone || user.email },
    { key: 'status', label: '状态' }
  ]
  const { sort: userSort, sortedItems: sortedUsers, changeSort: sortUsers } = useTableSort(matchingUsers, userColumns)
  const userQuery = computed(() => [userSearch.value, userSort.value])
  const { page: userPage, pages: userPages, pageItems: userPageItems } = usePagination(sortedUsers, userQuery, 10)
  let loadSequence = 0
  const loading = ref(false)
  const error = ref('')
  const dialog = ref(false)
  const editing = ref(null)
  const saving = ref(false)
  const statusBusy = ref(null)
  const formError = ref('')
  const form = ref({})
  const self = computed(() => editing.value !== null && String(editing.value) === String(auth.user?.id))
  const roles = Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }))
  const statuses = [{ value: 'active', label: '正常' }, { value: 'disabled', label: '禁用' }]

  async function loadUsers() {
    const sequence = ++loadSequence
    loading.value = true
    error.value = ''
    try {
      const response = await listUsers()
      if (sequence !== loadSequence) return
      users.value = response.data
      emit('summary', { total: users.value.length, disabled: users.value.filter(user => user.status === 'disabled').length })
    } catch (failure) {
      if (sequence !== loadSequence) return
      error.value = failure.message
      emit('summary', null)
    } finally {
      if (sequence === loadSequence) loading.value = false
    }
  }

  function openCreate() {
    if (saving.value) return
    editing.value = null
    form.value = { username: '', real_name: '', campus_id: '', role: 'student', status: 'active', phone: '', email: '', password: '', reason: '', original_identity: null }
    formError.value = ''
    dialog.value = true
  }

  function openEdit(user) {
    if (saving.value) return
    editing.value = user.id
    form.value = Object.fromEntries(['username', 'real_name', 'campus_id', 'role', 'status', 'phone', 'email'].map(key => [key, user[key] ?? '']))
    form.value.original_identity = { username: user.username, campus_id: user.campus_id ?? '', role: user.role }
    form.value.password = ''
    form.value.reason = ''
    formError.value = ''
    dialog.value = true
  }

  async function saveUser() {
    if (saving.value) return
    formError.value = ''
    let payload
    try { payload = userPayload(form.value, editing.value === null, form.value.original_identity) }
    catch (failure) { formError.value = failure.message; return }
    saving.value = true
    try {
      const response = editing.value === null ? await createUser(payload) : await updateUser(editing.value, payload)
      if (String(response.data.id) === String(auth.user?.id)) auth.setUser(response.data)
      dialog.value = false
      message.success('账号已保存')
      await loadUsers()
    } catch (failure) {
      formError.value = failure.message
    } finally {
      saving.value = false
    }
  }

  async function toggleStatus(user) {
    if (statusBusy.value !== null || String(user.id) === String(auth.user?.id)) return
    const status = user.status === 'active' ? 'disabled' : 'active'
    let reason
    try {
      const result = await promptDialog(`请填写${status === 'active' ? '启用' : '禁用'}「${user.username}」的理由`, '账号状态变更', { inputPattern: /\S/, inputErrorMessage: '操作理由不能为空' })
      reason = result.value.trim()
    } catch { return }
    statusBusy.value = user.id
    try {
      await setUserStatus(user.id, status, reason)
      message.success('账号状态已更新')
      await loadUsers()
    } catch (failure) {
      error.value = failure.message
    } finally {
      statusBusy.value = null
    }
  }

  return {
    users, userSearch, matchingUsers, userPage, userPages, userPageItems, userColumns, userSort, sortUsers,
    loading, error, dialog, editing, saving, statusBusy, formError, form, self, roles, statuses,
    loadUsers, openCreate, openEdit, saveUser, toggleStatus
  }
}
