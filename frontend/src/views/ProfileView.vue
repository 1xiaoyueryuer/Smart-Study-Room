<script setup>
import { ref, computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { fetchProfile, updateProfile, changePassword } from '../api/auth'
import { contactPayload } from '../components/admin/userForm.js'
import { message } from '../components/ui/feedback'
import SButton from '../components/ui/SButton.vue'
import { useAuthStore } from '../stores/auth'
import { getCreditOverview } from '../api/credit'
import SBanner from '../components/ui/SBanner.vue'
import ProfileIdentityCard from '../components/ProfileIdentityCard.vue'
import ProfileCreditRow from '../components/ProfileCreditRow.vue'
import ProfileContactForm from '../components/ProfileContactForm.vue'
import ProfilePasswordDialog from '../components/ProfilePasswordDialog.vue'
import ProfileRecordsPanel from '../components/ProfileRecordsPanel.vue'
import { useProfileCredit } from '../composables/useProfileCredit.js'

const auth = useAuthStore()
const campusNumberLabels = { student: '学号', staff: '工号', admin: '工号' }
const campusNumberLabel = computed(() => campusNumberLabels[auth.user?.role] || '校园编号')
const campusNumber = computed(() => auth.user?.campus_id || (auth.user?.role === 'student' ? auth.user.student_no : null) || '未登记')
const route = useRoute()
const restrictionsPanel = ref(null)
const recordsPanel = ref(null)
const {
  overview, creditLoading, creditError, creditHintOpen, creditChange,
  creditLogs, loadCredit, dispose: disposeCredit
} = useProfileCredit({
  auth,
  getCreditOverview,
  getRestrictionsPanel: () => recordsPanel.value || restrictionsPanel.value,
  getStorage: () => (typeof sessionStorage !== 'undefined' ? sessionStorage : null),
  setTimeoutFn: (callback, delay) => setTimeout(callback, delay),
  clearTimeoutFn: timer => clearTimeout(timer)
})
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

onMounted(async () => {
  await loadProfile()
  if (!auth.isOrdinary) return
  await loadCredit()
})
onBeforeUnmount(() => {
  disposeCredit()
})

const profileTabs = [
  { key: 'restrictions', label: '预约状态', title: '预约状态与限制' },
  { key: 'violations', label: '违规记录', title: '违规记录' },
  { key: 'appeals', label: '申诉进度', title: '本人申诉进度' },
  { key: 'reminders', label: '提醒', title: '本人提醒（不计违规）' },
  { key: 'credit', label: '信誉流水', title: '本人信誉分变动记录' }
]
const profileTab = ref('restrictions')
const mountedProfileTabs = ref(new Set(['restrictions']))
function selectProfileTab(key) {
  profileTab.value = key
  if (!mountedProfileTabs.value.has(key)) {
    mountedProfileTabs.value = new Set([...mountedProfileTabs.value, key])
  }
}
watch(() => route.fullPath, () => {
  const key = route.hash.slice(1)
  if (profileTabs.some(tab => tab.key === key)) selectProfileTab(key)
}, { immediate: true })
</script>

<template>
  <div v-reveal class="page-view">
    <header class="view-heading" data-page-title>
      <h1>个人中心</h1>
    </header>
    <div class="split profile-split" :class="{ 'profile-admin': auth.isAdmin }">
    <div class="split-left">
      <ProfileIdentityCard />

      <!-- 基本信息 + 联系方式与登录密码 -->
      <section class="card responsive-compact profile-combined-card">
        <div class="card-title-row"><h3>基本信息</h3><SButton size="sm" type="submit" form="profile-form" :loading="savingContacts" :disabled="profileLoading||!!profileError">保存资料</SButton></div>
        <div class="profile-combined">
          <div class="profile-info">
            <div class="info-row"><span>姓名</span><span class="info-value">{{ auth.user?.real_name || '未登记' }}</span></div>
            <div class="info-row"><span>{{ campusNumberLabel }}</span><span class="info-value">{{ campusNumber }}</span></div>
            <div class="info-row"><span>角色</span><span class="info-value">{{ auth.roleLabel }}</span></div>
            <div class="info-row"><span>账号状态</span><span class="info-value" :class="{ 'status-off': auth.user?.status !== 'active' }">{{ auth.user?.status === 'active' ? '正常' : '已禁用' }}</span></div>
            <ProfileCreditRow
              v-if="auth.isOrdinary"
              v-model:credit-hint-open="creditHintOpen"
              :overview="overview"
              :credit-change="creditChange"
              :credit-loading="creditLoading"
              :credit-error="creditError"
              @refresh="loadCredit()"
            />
          </div>

          <ProfileContactForm
            :loading="profileLoading"
            :error="profileError"
            :phone="contacts.phone"
            :email="contacts.email"
            :contact-error="contactError"
            :contact-success="contactSuccess"
            :saving-contacts="savingContacts"
            @update:phone="contacts.phone = $event"
            @update:email="contacts.email = $event"
            @retry="loadProfile"
            @submit="saveContacts"
            @open-password="openPassword"
          />
        </div>
      </section>

    </div>

    <ProfileRecordsPanel
      v-if="auth.isOrdinary"
      ref="recordsPanel"
      :tabs="profileTabs"
      :active-tab="profileTab"
      :mounted-tabs="mountedProfileTabs"
      :credit-logs="creditLogs"
      :overview="overview"
      :credit-loading="creditLoading"
      :credit-error="creditError"
      @select-tab="selectProfileTab"
      @refresh-credit="loadCredit()"
    />
    </div>
    <ProfilePasswordDialog
      v-model="passwordDialog"
      :saving="passwordSaving"
      :error="passwordError"
      :form="passwordForm"
      @update:field="setPasswordField"
      @submit="savePassword"
    />
  </div>
</template>

<style scoped>
.profile-combined { display: flex; flex-direction: column; gap: 0; }
@media (max-width: 900px) { .profile-combined { grid-template-columns: 1fr; } }
.info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px solid var(--hairline);
  font-size: var(--fs-body-sm);
}
.info-row span { color: var(--text-3); }
.info-row b { color: var(--text-1); font-weight: 600; }
.info-value { color: var(--text-1); font-weight: 400; }
.info-value.status-off { color: var(--red-strong); }
.info-row b.status-off { color: var(--red-strong); }

</style>
