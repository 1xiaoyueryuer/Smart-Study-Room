<script setup>
import StudyTips from '../components/StudyTips.vue'
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useNotificationStore } from '../stores/notification'
import { listMyReservations } from '../api/reservation'
import { getOverview } from '../api/stats'
import { listNotifications } from '../api/notification'
import { validOverview, ratioText } from '../composables/statsForm.js'
import { createStatsRefresh } from '../composables/statsRefresh.js'
import { formatCampusDateTime } from '../composables/campusDateTime.js'
import HomeHero from '../components/HomeHero.vue'
import HomeZoneSection from '../components/HomeZoneSection.vue'
import HomeLearningBoard from '../components/HomeLearningBoard.vue'
import HomeCancelNotice from '../components/HomeCancelNotice.vue'

const router = useRouter()
const auth = useAuthStore()
const notifStore = useNotificationStore()

const statsOverview = ref(null)
const statsError = ref('')
const statsLoading = ref(false)
const statsVisible = ref(true)
const unread = computed(() => notifStore.unread)
let unreadTimer = null
let disposed = false

const openAvailableSeats = computed(() => statsOverview.value?.current.open_available_seats ?? null)
const inUseNow = computed(() => statsOverview.value?.current.in_use_now ?? null)
const complaintTodoCount = computed(() => statsOverview.value?.current.complaint_todo_count ?? null)
const currentUsageText = computed(() => statsOverview.value ? ratioText(statsOverview.value.current.usage_ratio) : '尚未读取')
const statsSnapshotText = computed(() => statsOverview.value ? formatCampusDateTime(statsOverview.value.snapshot_at) : '')

// 本人最近一条有效预约：报告只要求本人记录，不做学习时长/排名等个人统计。
const reservations = ref([])
const reservationsLoading = ref(false)
const reservationsError = ref('')
const activeReservations = computed(() => reservations.value.filter(row => ['pending','checked_in'].includes(row.status)))

// 学生个人概览指标
const pendingCount = computed(() => reservations.value.filter(row => row.status === 'pending').length)
const checkedInCount = computed(() => reservations.value.filter(row => row.status === 'checked_in').length)
const completedCount = computed(() => reservations.value.filter(row => row.status === 'completed').length)
const totalCount = computed(() => reservations.value.length)

// 管理取消登录提示卡：只展示服务端真实通知，不伪造确认状态。
const cancellations = ref([])
async function loadCancellations() {
  if (!auth.isOrdinary) return
  try {
    const response = await listNotifications({ page: 1, page_size: 3, type: 'management_cancelled' })
    cancellations.value = (response.data?.items || []).filter(item => item.type === 'management_cancelled')
  } catch { cancellations.value = [] }
}

function refreshUnread() {
  notifStore.refresh()
}

async function loadReservations() {
  if (!auth.isOrdinary) return
  reservationsLoading.value = true
  reservationsError.value = ''
  try {
    const response = await listMyReservations({ page: 1, page_size: 20 })
    reservations.value = response.data?.items || []
  } catch (error) {
    reservationsError.value = error.message
  } finally {
    reservationsLoading.value = false
  }
}

const statsRefresh = createStatsRefresh({onVisibility:visible=>{statsVisible.value=visible},resources:{overview:{
  read:async()=>{
    if (!auth.isAdmin) return null
    const actor=auth.user?.id
    try { const response=await getOverview();return {actor,data:response.data} }
    catch(error) { if(!auth.isAdmin||auth.user?.id!==actor)return null;throw error }
  },
  success:result=>{
    if(!result||!auth.isAdmin||auth.user?.id!==result.actor)return null
    if(!validOverview(result.data))throw new Error('统计回执不完整，请重新读取')
    statsOverview.value=result.data;return result.data
  },
  failure:error=>{statsError.value=error.message||'统计读取失败'},
  loading:value=>{statsLoading.value=value;if(value)statsError.value=''}
}}})
function loadStats(){if(auth.isAdmin)return statsRefresh.refresh('overview')}

onMounted(async () => {
  if(auth.isAdmin){statsRefresh.select('overview',{});statsRefresh.start()}
  await Promise.all([loadReservations(), loadCancellations()])
  if (disposed) return
  refreshUnread()
  unreadTimer = setInterval(refreshUnread, 30000)
})

onUnmounted(() => {
  disposed = true
  statsRefresh.stop()
  if (unreadTimer) {
    clearInterval(unreadTimer)
    unreadTimer = null
  }
})

const shortcuts = computed(() => auth.isAdmin
  ? [
      { title: '热力图统计', desc: '真实使用记录 · 近七日趋势', icon: 'analytics', to: '/analytics' },
      { title: '管理端', desc: '自习室 · 座位 · 用户', icon: 'admin', to: '/admin' },
      { title: '个人中心', desc: '账户资料与联系方式', icon: 'profile', to: '/profile' }
    ]
  : [
      { title: '座位预约', desc: '按楼层分区选座 · 图列表双视图', icon: 'booking', to: '/booking' },
      { title: '我的预约', desc: '扫码签到 · 提前签退 · 使用记录', icon: 'reservations', to: '/mine' },
      { title: '求助与投诉', desc: '预约问题 · 设施报修 · 服务反馈', icon: 'ticket', to: '/complaints' },
      { title: '消息中心', desc: unread.value > 0 ? `${unread.value} 条未读` : '预约与反馈通知', icon: 'notification', to: '/notifications' }
    ])

// 自习室种类卡片：四个分区（与设计稿一致），入口统一去预约页。
// 自习室种类卡片：四个分区（与设计稿一致），入口统一去预约页。
const zones = [
  { key: 'A', name: 'A区', img: '/images/zone-a.jpg' },
  { key: 'B', name: 'B区', img: '/images/zone-b.jpg' },
  { key: 'C', name: 'C区', img: '/images/zone-c.jpg' },
  { key: 'D', name: 'D区', img: '/images/zone-d.jpg' }
]

function statusText(row) {
  return ({ pending: '待签到', checked_in: '使用中', completed: '已结束' })[row.status] || row.status
}
function timeText(row) {
  const start = (row.start_time || '').slice(0, 5)
  const end = (row.end_time || '').slice(0, 5)
  return `${row.res_date} ${start}—${end}`
}

const adminHeroActions = [
  { label: '查看统计', to: '/analytics' },
  { label: '管理端', to: '/admin', outline: true }
]
const userHeroActions = [
  { label: '立即预约', to: '/booking' },
  { label: '我的预约', to: '/mine', outline: true }
]
const adminKpis = computed(() => [
  { label: '使用中', value: inUseNow.value ?? '—' },
  { label: '开放可用', value: openAvailableSeats.value ?? '—' },
  { label: '使用比例', value: currentUsageText.value, text: true },
  { label: '投诉待办', value: complaintTodoCount.value ?? '—' }
])
const userKpis = computed(() => [
  { label: '待签到', value: pendingCount.value },
  { label: '使用中', value: checkedInCount.value },
  { label: '已结束', value: completedCount.value },
  { label: '累计预约', value: totalCount.value }
])
</script>

<template>
  <div v-reveal class="page-view home-page" :class="{ 'home-page--user': auth.isOrdinary, 'home-page--admin': auth.isAdmin }">
    <!-- ===== 管理员端：与用户端同款首页（不含我的学习安排） ===== -->
    <template v-if="auth.isAdmin">
      <div class="hero-zone">
        <HomeHero
          variant="admin"
          subtitle="查看真实使用统计与待办，安排今天的开放资源"
          :actions="adminHeroActions"
          :kpis="adminKpis"
          @action="target => router.push(target)"
        >
          <template #title><span class="hero-title-line">今日运营，一目了然</span></template>
        </HomeHero>
      </div>

      <HomeZoneSection mode="admin" :zones="zones" @manage="router.push('/admin')" />

      <div class="tips-anchor">
        <StudyTips title="管理提示">
          <ul class="tips tips-list">
            <li>资源变更先预览影响清单，确认后管理取消受影响预约，不记用户违约。</li>
            <li>投诉先受理再核实，未知身份不归责；设施报修由系统按影响范围和安全风险自动分级，存在安全风险固定5级。</li>
            <li>统计快照每 10 秒刷新，失败保留上次成功值与时间。</li>
            <li>评价隐藏后本人修改不自动恢复公开，需管理员复核。</li>
          </ul>
        </StudyTips>
      </div>
    </template>

    <!-- ===== 用户端：新版首页（设计稿） ===== -->
    <template v-else>
      <HomeCancelNotice v-if="cancellations.length" :notice="cancellations[0]" @navigate="target => router.push(target)" />

      <div class="hero-zone">
        <HomeHero
          variant="user"
          subtitle="预约专属座位，找到一段不被打扰的学习时光"
          :actions="userHeroActions"
          :kpis="userKpis"
          @action="target => router.push(target)"
        >
          <template #title>
            <span class="hero-title-line">今日宜专注，</span>
            <span class="hero-title-line">让每一次坐下都<span class="hero-title-gold">算数</span></span>
          </template>
        </HomeHero>

        <!-- 右上角黑板面板：我的学习安排（保留原有数据与入口） -->
        <HomeLearningBoard
          :loading="reservationsLoading"
          :error="reservationsError"
          :items="activeReservations"
          :status-text="statusText"
          :time-text="timeText"
        />
      </div>

      <HomeZoneSection mode="user" :zones="zones" />

      <div class="user-bottom">
        <StudyTips title="使用须知">
          <ul class="tips tips-list">
            <li>可预约今天到后天的座位，每次至少 30 分钟。</li>
            <li>请在预约卡片显示的截止时间前扫描座位二维码。</li>
            <li>开始前取消不扣分。提前离开时可以签退。</li>
          </ul>
        </StudyTips>
      </div>
    </template>
  </div>
</template>

<style scoped>
.home-page { padding-top: 22px; }

/* 管理员端：与用户端同款底色与信息层级（无我的学习安排） */
.home-page--admin { background: var(--canvas); box-shadow: 0 0 0 100vmax var(--canvas); padding-top: 28px; }
.tips-anchor { margin-top: auto; min-width: 0; }

/* ============ 用户端新版首页（按参考图） ============ */
/* 整页底色：浅薄荷白 */
.home-page--user { background: var(--canvas); box-shadow: 0 0 0 100vmax var(--canvas); padding-top: 28px; }

/* 顶部区：照片整幅铺满上半屏，文字/按钮/统计由 HTML 渲染 */
.hero-zone { position: relative; margin-bottom: 34px; }

.user-bottom { margin-top: 8px; }
/* 首页提示卡（使用须知 / 管理提示）改为纯白 */
.home-page :deep(.tips-surface) {
  background: #ffffff;
  border-color: rgba(20, 40, 32, .08);
}
</style>
