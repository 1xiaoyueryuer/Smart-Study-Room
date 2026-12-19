<script setup>
import { usePagination } from '../composables/usePagination'
import SPagination from '../components/ui/SPagination.vue'
import { ref, computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { fetchProfile, updateProfile, changePassword } from '../api/auth'
import { contactPayload } from '../components/admin/userForm.js'
import { message } from '../components/ui/feedback'
import SInput from '../components/ui/SInput.vue'
import SButton from '../components/ui/SButton.vue'
import SDialog from '../components/ui/SDialog.vue'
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
            <div v-if="auth.isOrdinary" class="info-row credit-row">
              <div class="credit-label">
                <span>{{ overview?.history_only ? '历史信誉分' : '当前信誉分' }}</span>
                <div
                  v-if="overview && !overview.history_only"
                  class="credit-help"
                  @pointerenter="$event.pointerType !== 'touch' && (creditHintOpen = true)"
                  @pointerleave="$event.pointerType !== 'touch' && (creditHintOpen = false)"
                >
                  <button
                    type="button"
                    class="credit-help-button"
                    aria-label="信誉分温馨提示"
                    :aria-describedby="creditHintOpen ? 'profile-credit-help' : undefined"
                    @focus="$event.target.matches(':focus-visible') && (creditHintOpen = true)"
                    @blur="creditHintOpen = false"
                    @click="creditHintOpen = $event.pointerType === 'touch' ? !creditHintOpen : true"
                    @keydown.esc.stop="creditHintOpen = false"
                  >!</button>
                  <div v-show="creditHintOpen" id="profile-credit-help" class="credit-help-popup" role="tooltip">
                    <p>本轮有效违规 {{ overview.violation_count }} 次，每次扣 {{ overview.deduction_per_violation }} 分。</p>
                    <p v-if="overview.reset_at">
                      当前预计恢复满分时间
                      <time :datetime="overview.reset_at">{{ formatCampusDateTime(overview.reset_at) }}</time>
                    </p>
                    <p v-else>暂无待恢复的扣分。</p>
                  </div>
                </div>
              </div>
              <div class="credit-inline">
                <div class="credit-score">
                  <b class="credit-score-value">{{ overview?.score ?? '—' }}</b>
                  <div class="credit-feedback-live" role="status">
                    <Transition name="credit-reaction">
                      <div v-if="creditChange" class="credit-feedback" :class="creditChange > 0 ? 'credit-feedback--up' : 'credit-feedback--down'">
                        <span class="credit-emoji" aria-hidden="true">{{ creditChange > 0 ? '🎉' : '😢' }}</span>
                        <strong>信誉分{{ creditChange > 0 ? '增加' : '减少' }} {{ Math.abs(creditChange) }} 分</strong>
                      </div>
                    </Transition>
                  </div>
                </div>
                <SButton v-if="!creditError" size="sm" variant="ghost" :loading="creditLoading" @click="loadCredit()">刷新</SButton>
              </div>
            </div>
            <SBanner v-if="creditError" type="error" role="alert" title="暂时无法显示信誉分">
              <SButton size="sm" @click="loadCredit()">重新查询</SButton>
            </SBanner>
          </div>

          <div class="profile-edit">
            <p v-if="profileLoading" class="muted" role="status">正在读取最新资料…</p>
            <SBanner v-else-if="profileError" type="error" title="暂时无法加载个人资料"><SButton size="sm" @click="loadProfile">重新加载</SButton></SBanner>
            <form id="profile-form" v-else class="contact-form" @submit.prevent="saveContacts">
              <div class="password-field">
                <div class="password-row">
                  <span class="field-label">密码 <span class="req">*</span><span class="field-hint-inline">（初次使用必须修改，之后可在此再次修改）</span></span>
                  <SButton size="sm" type="button" @click="openPassword">修改密码</SButton>
                </div>
              </div>
              <label><span class="field-label">联系电话 <span class="req">*</span></span><SInput v-model="contacts.phone" type="tel" maxlength="30" autocomplete="tel" /></label>
              <label>邮箱（选填）<SInput v-model="contacts.email" type="email" maxlength="254" autocomplete="email" /></label>
              <p v-if="contactError" role="alert" class="contact-error">{{ contactError }}</p>
              <p v-if="contactSuccess" role="status">{{ contactSuccess }}</p>
            </form>
          </div>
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
    <SDialog v-model="passwordDialog" title="修改登录密码" width="420px" :show-close="!passwordSaving" :close-on-click-modal="!passwordSaving">
      <form id="password-form" class="password-form" @submit.prevent="savePassword">
        <label>当前密码<SInput v-model="passwordForm.current_password" type="password" show-password autocomplete="current-password" /></label>
        <label>新密码<SInput v-model="passwordForm.new_password" type="password" show-password autocomplete="new-password" /></label>
        <label>确认新密码<SInput v-model="passwordForm.confirm_password" type="password" show-password autocomplete="new-password" /></label>
        <SBanner v-if="passwordError" type="error" :title="passwordError" />
      </form>
      <template #footer>
        <SButton :disabled="passwordSaving" @click="passwordDialog = false">取消</SButton>
        <SButton type="submit" form="password-form" variant="primary" :loading="passwordSaving">保存新密码</SButton>
      </template>
    </SDialog>
  </div>
</template>

<style scoped>
.contact-form { display: grid; gap: 0; }
.contact-form > label, .password-field { padding: 8px 0 12px; border-bottom: 1px solid var(--hairline); }
.contact-form > label:last-of-type { border-bottom: none; }
.contact-form label { display: grid; gap: 7px; font-size: var(--fs-body-sm); color: var(--text-2); }
.profile-combined { display: flex; flex-direction: column; gap: 0; }
.profile-edit { min-width: 0; }
.password-field { display: grid; gap: 7px; }
.field-label { font-size: var(--fs-body-sm); color: var(--text-2); }
.password-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.field-hint { margin: 0; color: var(--text-4); font-size: var(--fs-caption); line-height: 1.6; }
.field-hint-inline { color: var(--text-4); font-size: var(--fs-caption); font-weight: 400; }
.req { color: var(--red); }
.password-form { display: grid; gap: 12px; }
.password-form label { display: grid; gap: 7px; }
@media (max-width: 900px) { .profile-combined { grid-template-columns: 1fr; } }
.contact-error { color: var(--red-strong); }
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


.credit-row { position: relative; gap: 8px; }
.credit-label, .credit-inline { display: inline-flex; align-items: center; gap: 8px; }
.credit-help-button {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border: 1px solid var(--border-strong);
  border-radius: var(--r-full);
  background: var(--surface-2);
  color: var(--primary-active);
  font: inherit;
  font-weight: 700;
  cursor: help;
}
.credit-help-button:hover, .credit-help-button:focus-visible {
  background: var(--primary-weak);
}
.credit-help-button:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
.credit-help-popup {
  position: absolute;
  z-index: var(--z-popover);
  inset-block-start: calc(50% + 12px);
  inset-inline-start: 0;
  width: min(280px, 100%);
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--surface);
  box-shadow: var(--shadow-3);
  color: var(--text-2);
  font-size: var(--fs-caption);
  line-height: 1.6;
}
.credit-help-popup p { margin: 0; }
.credit-help-popup p + p { margin-top: 6px; }
.credit-help-popup time { display: block; color: var(--text-1); font-variant-numeric: tabular-nums; }
.credit-score { position: relative; }
.info-row .credit-score-value {
  display: grid;
  place-items: center;
  min-width: 56px;
  min-height: 36px;
  padding-inline: 10px;
  border: 1px solid var(--border-strong);
  border-radius: var(--r-md);
  background: linear-gradient(155deg, var(--surface) 10%, var(--primary-weak));
  box-shadow: inset 0 0 0 2px var(--surface);
  color: var(--primary-active);
  font-size: 20px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.credit-feedback {
  position: absolute;
  z-index: var(--z-popover);
  inset-block-end: calc(100% + 8px);
  inset-inline-end: -32px;
  display: flex;
  align-items: center;
  gap: 8px;
  width: max-content;
  padding: 7px 12px;
  border: 1px solid var(--border-strong);
  border-radius: var(--r-lg);
  box-shadow: var(--shadow-3);
  font-size: var(--fs-caption);
  pointer-events: none;
}
.credit-feedback--up { color: var(--green-strong); background: var(--green-faint); }
.credit-feedback--down { color: var(--red-strong); background: var(--red-faint); }
.credit-feedback .credit-emoji { font-size: 25px; line-height: 1.2; }
.credit-reaction-enter-active, .credit-reaction-leave-active {
  transition: opacity var(--dur-2) var(--ease-out), transform var(--dur-2) var(--ease-out);
}
.credit-reaction-enter-from, .credit-reaction-leave-to { opacity: 0; transform: translateY(6px) scale(.9); }
@media (prefers-reduced-motion: reduce) {
  .credit-reaction-enter-active, .credit-reaction-leave-active { transition: none; }
}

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
