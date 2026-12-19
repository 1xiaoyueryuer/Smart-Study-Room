<script setup>
import { computed } from 'vue'
import { notificationContent, restrictionNoticeOf, reservationTarget, appealTarget, restrictionTarget, violationTarget, complaintTarget, adminWorkTarget, hasNotificationTarget } from '../composables/notificationPage.js'
import { reviewNotificationTarget } from '../composables/reviewManagement.js'
import { formatCampusDateTime } from '../composables/campusDateTime.js'
import SButton from './ui/SButton.vue'
import SEmpty from './ui/SEmpty.vue'

const props = defineProps({
  selected: { type: Object, default: null },
  typeMeta: { type: Object, required: true }
})
defineEmits(['close'])

const selectedRestrictionNotice = computed(() => restrictionNoticeOf(props.selected))
function linked(item) { return hasNotificationTarget(item, reviewNotificationTarget) }
function cancelLink(item) {
  const target = reservationTarget(item)
  return target ? { ...target, query: { ...target.query, action: 'cancel' } } : null
}
</script>

<template>
  <section class="card notif-detail-panel">
    <template v-if="selected">
      <header class="detail-head">
        <span class="pill" :style="{color:typeMeta[selected.type]?.color,background:typeMeta[selected.type]?.bg}">{{ typeMeta[selected.type]?.text || '历史消息' }}</span>
        <span class="detail-sent">发送时间 <time>{{ formatCampusDateTime(selected.created_at) }}</time></span>
        <SButton size="sm" @click="$emit('close')">关闭</SButton>
      </header>
      <h3>{{ selected.title }}</h3>
      <section v-if="selectedRestrictionNotice" class="restriction-notice" aria-label="预约限制详情">
        <dl class="restriction-notice__facts">
          <div>
            <dt>暂停原因</dt>
            <dd>{{ selectedRestrictionNotice.reason }}</dd>
          </div>
          <div class="restriction-notice__deadline">
            <dt>限制截止时间</dt>
            <dd><time>{{ selectedRestrictionNotice.deadline }}</time></dd>
          </div>
          <div>
            <dt>现有预约</dt>
            <dd class="restriction-notice__appointments">
              <p v-if="selectedRestrictionNotice.cancelledPendingCount">已取消 {{ selectedRestrictionNotice.cancelledPendingCount }} 条尚未签到的预约。</p>
              <p v-else>此次限制未取消任何预约。</p>
              <p>已签到的预约可继续使用至原定结束时间。</p>
            </dd>
          </div>
        </dl>
      </section>
      <p v-else class="detail-content">{{ notificationContent(selected) }}</p>

      <section v-if="selected.type==='management_cancelled'" class="cancel-card">
        <h4>预约已取消</h4>
        <p>原因：{{ selected.cancel_reason || selected.content || '未提供' }}</p>
        <p v-if="selected.expected_reopen_at">预计恢复：{{ formatCampusDateTime(selected.expected_reopen_at) }}</p>
        <p v-else>恢复开放时间待定。</p>
        <p>这次取消不会计入你的违规记录。</p>
        <div class="row-actions">
          <RouterLink :to="{name:'complaints',query:{type:'service'}}" class="action-link">需要协助</RouterLink>
        </div>
      </section>

      <section class="detail-actions">
        <RouterLink v-if="cancelLink(selected)" :to="cancelLink(selected)" class="action-link">查看并取消预约</RouterLink>
        <RouterLink v-else-if="reservationTarget(selected)" :to="reservationTarget(selected)" class="action-link">查看我的预约</RouterLink>
        <RouterLink v-if="reviewNotificationTarget(selected)" :to="reviewNotificationTarget(selected)" class="action-link">查看评价</RouterLink>
        <RouterLink v-if="appealTarget(selected)" :to="appealTarget(selected)" class="action-link">查看申诉结果</RouterLink>
        <RouterLink v-if="restrictionTarget(selected)" :to="restrictionTarget(selected)" class="action-link">查看预约限制</RouterLink>
        <RouterLink v-if="violationTarget(selected)" :to="violationTarget(selected)" class="action-link">查看违规记录</RouterLink>
        <RouterLink v-if="complaintTarget(selected)" :to="complaintTarget(selected)" class="action-link">查看工单进度</RouterLink>
        <RouterLink v-if="adminWorkTarget(selected)" :to="adminWorkTarget(selected)" class="action-link">{{ selected.type === 'admin_appeal_submitted' ? '查看申诉' : '查看工单' }}</RouterLink>
        <p v-if="!linked(selected) && selected.type !== 'system'" class="muted">这条消息没有详情入口。</p>
      </section>
    </template>
    <SEmpty v-else icon="inbox" description="选择一条消息查看详情"/>
  </section>
</template>

<style scoped>
.notif-detail-panel { display: flex; flex-direction: column; min-width: 0; min-height: 420px; height: 100%; }
/* 未选中消息时，空态在详情卡片内上下居中 */
.notif-detail-panel :deep(.empty-state) { flex: 1 1 auto; }
.detail-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-bottom: 12px; border-bottom: 1px solid var(--hairline); margin-bottom: 14px; }
.detail-sent { color: var(--text-4); font-size: var(--fs-caption); }
.notif-detail-panel h3 { font-size: 26px; color: var(--text-1); margin-bottom: 12px; }
.detail-content { white-space: pre-wrap; color: var(--text-2); line-height: 1.75; }
.restriction-notice { margin: 2px 0 12px; padding: 14px 0 16px; border-bottom: 1px solid var(--hairline); }
.restriction-notice__facts { display: grid; gap: 14px; margin: 0; }
.restriction-notice__facts > div { display: grid; grid-template-columns: minmax(112px, 150px) minmax(0, 1fr); gap: 12px; align-items: start; }
.restriction-notice__facts dt { color: var(--text-3); font-size: var(--fs-caption); }
.restriction-notice__facts dd { min-width: 0; margin: 0; color: var(--text-1); line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; }
.restriction-notice__deadline dd { color: var(--primary-active); font-size: 18px; font-weight: 650; font-variant-numeric: tabular-nums; }
.restriction-notice__appointments { display: grid; gap: 4px; }
.restriction-notice__appointments p { margin: 0; }
.cancel-card { margin-top: 18px; padding: 16px 18px; border: 1px solid var(--amber-weak); background: var(--amber-faint); border-radius: var(--r-lg); display: grid; gap: 8px; }
.cancel-card h4 { font-family: var(--font-display); color: var(--text-1); font-size: 16px; }
.cancel-card p { color: var(--text-2); font-size: var(--fs-body-sm); line-height: 1.65; }
.detail-actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 22px; padding-top: 16px; border-top: 1px solid var(--hairline); align-items: center; }
.action-link { color: var(--primary); font-size: var(--fs-body-sm); text-decoration: none; }
.action-link:hover { text-decoration: underline; }
.row-actions { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-top: 6px; }
@media (max-width: 560px) {
  .restriction-notice__facts > div { grid-template-columns: minmax(0, 1fr); gap: 4px; }
}
</style>
