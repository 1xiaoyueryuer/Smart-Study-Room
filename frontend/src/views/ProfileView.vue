<script setup>
import { usePagination } from '../composables/usePagination'
import SPagination from '../components/ui/SPagination.vue'
import { ref, computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { fetchProfile, updateProfile, changePassword } from '../api/auth'
import { contactPayload } from '../components/admin/userForm.js'
import { message } from '../components/ui/feedback'
import SButton from '../components/ui/SButton.vue'
import { useAuthStore } from '../stores/auth'
import { getCreditOverview } from '../api/credit'
import SEmpty from '../components/ui/SEmpty.vue'
import RemindersPanel from '../components/RemindersPanel.vue'
import AppealsPanel from '../components/AppealsPanel.vue'
import RestrictionsPanel from '../components/RestrictionsPanel.vue'
import ViolationsPanel from '../components/ViolationsPanel.vue'
import SBanner from '../components/ui/SBanner.vue'
import { formatCampusDateTime } from '../composables/campusDateTime.js'
import ProfileIdentityCard from '../components/ProfileIdentityCard.vue'
import ProfileCreditRow from '../components/ProfileCreditRow.vue'
import ProfileContactForm from '../components/ProfileContactForm.vue'
import ProfilePasswordDialog from '../components/ProfilePasswordDialog.vue'
import { useProfileCredit } from '../composables/useProfileCredit.js'

const auth = useAuthStore()
const campusNumberLabels = { student: '学号', staff: '工号', admin: '工号' }
const campusNumberLabel = computed(() => campusNumberLabels[auth.user?.role] || '校园编号')
const campusNumber = computed(() => auth.user?.campus_id || (auth.user?.role === 'student' ? auth.user.student_no : null) || '未登记')
const route = useRoute()
const restrictionsPanel = ref(null)
const {
  overview, creditLoading, creditError, creditHintOpen, creditChange,
  creditLogs, loadCredit, dispose: disposeCredit
} = useProfileCredit({
  auth,
  getCreditOverview,
  getRestrictionsPanel: () => restrictionsPanel.value,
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
const { page, pages, pageItems } = usePagination(creditLogs, null)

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

    <div v-if="auth.isOrdinary" class="split-right profile-records">
      <nav class="profile-tabs" role="tablist" aria-label="本人记录">
        <button v-for="tab in profileTabs" :key="tab.key" type="button" role="tab" :aria-selected="profileTab===tab.key" :class="{active:profileTab===tab.key}" :title="tab.title" @click="selectProfileTab(tab.key)">{{tab.label}}</button>
      </nav>
      <RestrictionsPanel v-if="mountedProfileTabs.has('restrictions')" v-show="profileTab==='restrictions'" ref="restrictionsPanel" />
      <ViolationsPanel v-if="mountedProfileTabs.has('violations')" v-show="profileTab==='violations'" />
      <AppealsPanel v-if="mountedProfileTabs.has('appeals')" v-show="profileTab==='appeals'" />
      <RemindersPanel v-if="mountedProfileTabs.has('reminders')" v-show="profileTab==='reminders'" />
      <section v-if="mountedProfileTabs.has('credit')" v-show="profileTab==='credit'" class="card">
        <div class="card-title-row">
          <h3>信誉分变动记录</h3>
          <SButton v-if="!creditError" size="sm" :loading="creditLoading" @click="loadCredit()">刷新</SButton>
        </div>
        <p v-if="creditLoading" role="status">正在加载信誉分记录…</p>
        <SBanner v-else-if="creditError" type="error" title="暂时无法加载信誉分记录">
          <SButton size="sm" @click="loadCredit()">重新加载</SButton>
        </SBanner>
        <div v-if="creditLogs.length" v-list-motion="pageItems.map(row => row.recordKey).join()" class="table-wrap">
          <div class="table-scroll" tabindex="0" aria-label="信誉分变动记录，可左右滑动">
            <table class="table credit-table">
              <thead>
                <tr>
                  <th style="width:180px">时间</th>
                  <th style="width:100px">变动</th>
                  <th style="width:110px">变动后分数</th>
                  <th style="min-width:220px">事由</th>
                  <th style="width:110px">关联记录</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in pageItems" :key="row.recordKey">
                  <td class="num">{{ formatCampusDateTime(row.created_at) }}</td>
                  <td>
                    <span :class="{ up: row.delta > 0, down: row.delta < 0 }">
                      {{ row.delta > 0 ? '+' + row.delta : row.delta }}
                    </span>
                  </td>
                  <td class="num">{{ row.score_after ?? '—' }}</td>
                  <td><span v-if="row.historical" class="muted">历史 · </span>{{ row.reason }}</td>
                  <td class="num">{{ row.violation_id ? '违规 #' + row.violation_id : row.reservation_id ? '预约 #' + row.reservation_id : '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <SEmpty v-else-if="!creditLoading && !creditError && overview" description="尚无信誉分变动记录" />
        <SPagination v-model="page" :pages="pages" :total="creditLogs.length" />
      </section>
    </div>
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
.profile-records { display: flex; flex-direction: column; gap: 16px; }
.profile-tabs { display: flex; flex-wrap: wrap; gap: 6px; padding: 6px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg); }
.profile-tabs button {
  all: unset;
  flex: 1 1 0;
  box-sizing: border-box;
  text-align: center;
  padding: 9px 12px;
  border-radius: var(--r-md);
  color: var(--text-2);
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;
}
.profile-tabs button:hover { background: var(--surface-2); color: var(--text-1); }
.profile-tabs button.active { background: var(--primary-weak); color: var(--primary-active); font-weight: 600; }

.credit-table { min-width: 640px; }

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

.up   { color: var(--green-strong); font-weight: 700; font-variant-numeric: tabular-nums; }
.down { color: var(--red-strong); font-weight: 700; font-variant-numeric: tabular-nums; }
</style>
