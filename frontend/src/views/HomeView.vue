<script setup>
import StudyTips from '../components/StudyTips.vue'
import { onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useNotificationStore } from '../stores/notification'
import { listMyReservations } from '../api/reservation'
import { getOverview } from '../api/stats'
import { listNotifications } from '../api/notification'
import { createStatsRefresh } from '../composables/statsRefresh.js'
import HomeHero from '../components/HomeHero.vue'
import HomeZoneSection from '../components/HomeZoneSection.vue'
import HomeLearningBoard from '../components/HomeLearningBoard.vue'
import HomeCancelNotice from '../components/HomeCancelNotice.vue'
import { useHomeReservations } from '../composables/useHomeReservations.js'
import { useHomeStats } from '../composables/useHomeStats.js'
import { useHomeDashboard } from '../composables/useHomeDashboard.js'

const router = useRouter()
const auth = useAuthStore()
const notifStore = useNotificationStore()
const {
  reservations,
  reservationsLoading,
  reservationsError,
  activeReservations,
  pendingCount,
  checkedInCount,
  completedCount,
  totalCount,
  cancellations,
  loadReservations,
  loadCancellations
} = useHomeReservations({ auth, listMyReservations, listNotifications })

const {
  statsOverview, statsError, statsLoading, statsVisible,
  openAvailableSeats, inUseNow, complaintTodoCount, currentUsageText, statsSnapshotText,
  statsRefresh, loadStats, start: startStats, stop: stopStats
} = useHomeStats({ auth, createStatsRefresh, getOverview })
const {
  unread,shortcuts,zones,statusText,timeText,
  adminHeroActions,userHeroActions,adminKpis,userKpis
}=useHomeDashboard({
  auth,notifStore,pendingCount,checkedInCount,completedCount,totalCount,
  inUseNow,openAvailableSeats,currentUsageText,complaintTodoCount
})
let unreadTimer = null
let disposed = false

function refreshUnread() {
  notifStore.refresh()
}

onMounted(async () => {
  startStats()
  await Promise.all([loadReservations(), loadCancellations()])
  if (disposed) return
  refreshUnread()
  unreadTimer = setInterval(refreshUnread, 30000)
})

onUnmounted(() => {
  disposed = true
  stopStats()
  if (unreadTimer) {
    clearInterval(unreadTimer)
    unreadTimer = null
  }
})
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
