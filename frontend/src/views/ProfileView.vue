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
import { useProfileForms } from '../composables/useProfileForms.js'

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
const {
  contacts, profileLoading, profileError, contactError, contactSuccess, savingContacts,
  passwordDialog, passwordSaving, passwordError, passwordForm,
  loadProfile, saveContacts, openPassword, setPasswordField, savePassword
} = useProfileForms({ auth, fetchProfile, updateProfile, changePassword, contactPayload, message })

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
