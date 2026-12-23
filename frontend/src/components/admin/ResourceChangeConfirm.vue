<script setup>
import { formatCampusDateTime } from '../../composables/campusDateTime.js'
import { onBeforeUnmount } from 'vue'
import { previewResourceChange, confirmResourceChange } from '../../api/resourceChange'
import SDialog from '../ui/SDialog.vue'
import SButton from '../ui/SButton.vue'
import SInput from '../ui/SInput.vue'
import SBanner from '../ui/SBanner.vue'
import { useResourceChangeConfirm } from '../../composables/useResourceChangeConfirm.js'
const {
  visible,loading,submitting,uncertain,stale,preview,error,operationId,
  coordinationConfirmed,coordinationNote,locked,impactCount,changeLabels,changeSummary,
  run,cancel,onVisibility,loadPreview,confirm,dispose
}=useResourceChangeConfirm({previewResourceChange,confirmResourceChange,crypto})
onBeforeUnmount(()=>{dispose()})
defineExpose({run})
</script>
<template>
  <SDialog :model-value="visible" title="确认资源变更" width="1000px" :show-close="!locked" :close-on-click-modal="!locked" :close-on-escape="!locked" @update:model-value="onVisibility">
    <section class="change-preview">
      <p v-if="loading" role="status">正在核对变更影响…</p>
      <SBanner v-if="error" type="error" :title="error" />
      <template v-if="preview && !loading">
        <h4>{{ changeLabels[preview.normalized_proposal.change_type] }}<template v-if="preview.target_label"> · {{ preview.target_label }}</template></h4>
        <ul class="change-summary"><li v-for="line in changeSummary" :key="line">{{ line }}</li></ul>
        <p>本次公开变更理由：{{ preview.normalized_proposal.payload.reason }}</p>
        <p v-if="!impactCount">本次变更不影响已有预约。</p>
        <SBanner v-else type="warning" title="保存后将立即取消受影响的预约">
          <p>共 {{ impactCount }} 条预约受影响。系统会记录取消原因，用户不会因此被记违规。</p>
          <p v-if="preview.in_use.length">其中 {{ preview.in_use.length }} 条正在使用，将立即结束并结算。请先与使用者现场协调。临时停用安排在未来时，也会立即结束这些预约。</p>
        </SBanner>
        <template v-for="group in [{label:'待签到',rows:preview.pending},{label:'使用中',rows:preview.in_use}]" :key="group.label">
          <div v-if="group.rows.length">
            <h4>{{ group.label }}</h4>
            <div class="table-wrap"><div class="table-scroll" tabindex="0" :aria-label="group.label"><table class="table impact-table"><thead><tr><th>预约 / 使用者</th><th>座位</th><th>日期 / 原时段</th><th>签到时间</th></tr></thead><tbody><tr v-for="row in group.rows" :key="row.reservation_id"><td>#{{ row.reservation_id }} · {{ row.real_name || `用户${row.user_id}` }}</td><td>{{ row.seat_no }}</td><td>{{ row.date }} {{ row.start_time }}–{{ row.end_time }}</td><td>{{ row.checkin_at ? formatCampusDateTime(row.checkin_at) : '未签到' }}</td></tr></tbody></table></div></div>
          </div>
        </template>
        <div v-if="preview.in_use.length" class="coordination">
          <label><input v-model="coordinationConfirmed" type="checkbox" :disabled="locked || stale" /> 我已与使用者沟通，可以立即结束预约</label>
          <label>现场协调情况（仅管理员可见）<SInput v-model="coordinationNote" type="textarea" maxlength="1000" :disabled="locked || stale" placeholder="填写现场协调情况" /></label>
        </div>
        <details><summary>查看详细记录</summary><p>预览时间 {{ formatCampusDateTime(preview.server_now) }} · 操作编号 {{ operationId }}</p><pre>{{ JSON.stringify(preview.normalized_proposal, null, 2) }}</pre><pre>{{ JSON.stringify(preview.versions, null, 2) }}</pre><p class="fingerprint">影响指纹：{{ preview.impact_hash }}</p></details>
        <p v-if="stale" role="status">预览已失效。</p>
      </template>
    </section>
    <template #footer>
      <div class="change-actions">
      <SButton :disabled="locked" @click="cancel">取消，保留原表单</SButton>
      <SButton v-if="!uncertain" :loading="loading" :disabled="submitting" @click="loadPreview">重新预览</SButton>
      <SButton :variant="impactCount ? 'soft-danger' : 'primary'" :loading="submitting" :disabled="loading || !preview || stale" @click="confirm">{{ uncertain ? '重试确认本次变更' : impactCount ? `保存并取消 ${impactCount} 条预约` : '确认保存' }}</SButton>
      </div>
    </template>
  </SDialog>
</template>
<style scoped>
.change-actions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:10px;width:100%;min-width:0}.change-actions :deep(.s-btn){max-width:100%;height:auto;min-height:34px}.change-actions :deep(.s-btn__content){white-space:normal}.change-preview{display:grid;gap:12px;min-width:0}.change-summary{padding-left:20px;line-height:1.8;overflow-wrap:anywhere}.change-preview pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:var(--fs-caption)}.fingerprint{overflow-wrap:anywhere}.impact-table{min-width:650px}.coordination{display:grid;gap:10px}.coordination label{display:block;overflow-wrap:anywhere}.coordination label:has(textarea){display:grid;gap:8px}
</style>
