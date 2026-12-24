<script setup>
import { campusDateTimeMillis, formatCampusDateTime } from '../../composables/campusDateTime.js'
import { onMounted, onBeforeUnmount } from 'vue'
import ResourceChangeConfirm from './ResourceChangeConfirm.vue'
import { getRoomSchedule, listUnavailability, listRoomSeats } from '../../api/admin'
import { operationReason } from './userForm.js'
import SButton from '../ui/SButton.vue'
import SInput from '../ui/SInput.vue'
import RecordDateFilter from '../RecordDateFilter.vue'
import SSelect from '../ui/SSelect.vue'
import SBanner from '../ui/SBanner.vue'
import SortableTableHeader from './SortableTableHeader.vue'
import { useOpeningManagement } from '../../composables/useOpeningManagement.js'
import { useTableSort } from '../../composables/useTableSort.js'

const props = defineProps({ roomId: { type: Number, required: true } })
const emit = defineEmits(['changed'])
const {
  loading, error, formError, success, saving, version, weekly, exceptions, blocks, seats,
  mode, weekday, date, windows, scheduleReason, blockId, blockForm, cancellation, cancelReason, changeConfirm,
  weekdays, scopes, existingException,
  loadAll, chooseExceptionDate, loadSelection, addWindow,
  saveSchedule, editBlock, saveBlock, openCancellation, cancelBlock, dispose
} = useOpeningManagement({ props, emit, getRoomSchedule, listUnavailability, listRoomSeats, operationReason })

function blockTarget(block) {
  if (!block.seat_id) return '整个空间'
  const seat = seats.value.find(seat => seat.id === block.seat_id)
  return `座位 ${seat?.seat_no || block.seat_id}`
}

const blockColumns = [
  { key: 'scope', label: '对象', value: blockTarget },
  { key: 'start_at', label: '校园时间起止', sortBy: '开始时间', value: block => campusDateTimeMillis(block.start_at) },
  { key: 'reason', label: '原因' },
  { key: 'cancelled', label: '状态' }
]
const { sort: blockSort, sortedItems: sortedBlocks, changeSort: sortBlocks } = useTableSort(blocks, blockColumns)
onBeforeUnmount(() => { dispose() })
onMounted(async () => { await loadAll(); if (!error.value) loadSelection() })
</script>
<template>
  <section class="schedule-management">
    <p class="muted">版本：{{ version ?? '—' }}。</p>
    <SButton size="sm" :loading="loading" :disabled="saving" @click="loadAll">重新加载安排和版本</SButton>
    <p v-if="loading" role="status">正在读取开放安排及停用记录…</p><SBanner v-if="error" type="error" :title="error" />
    <SBanner v-if="formError" type="error" :title="formError" /><SBanner v-if="success" type="success" :title="success" />
    <div v-if="!loading && !error" class="schedule-content">
      <h3>每周安排 / 日期例外</h3>
      <form class="schedule-form" @submit.prevent="saveSchedule(false)">
        <label>安排类型<SSelect v-model="mode" :disabled="saving" :options="[{value:'weekday',label:'每周安排'},{value:'date',label:'日期例外'}]" @change="loadSelection" /></label>
        <label v-if="mode==='weekday'">ISO星期<SSelect v-model="weekday" :options="weekdays" :disabled="saving" @change="loadSelection" /></label>
        <RecordDateFilter v-else :model-value="date" label="例外日期" :disabled="saving" as-dialog @update:model-value="chooseExceptionDate" />
        <p class="muted full-width">例外覆盖整天；空窗口即闭馆。</p>
        <div v-for="(window,index) in windows" :key="index" class="window-row full-width"><label>开始<SInput v-model="window.start" type="time" required :disabled="saving" /></label><label>结束（可填24:00）<SInput v-model="window.end" required maxlength="5" pattern="([01][0-9]|2[0-3]):[0-5][0-9]|24:00" placeholder="22:00或24:00" :disabled="saving" /></label><SButton size="sm" :disabled="saving" @click="windows.splice(index,1)">移除时段</SButton></div>
        <p v-if="!windows.length" class="muted full-width">保存后闭馆。</p>
        <SButton :disabled="saving" @click="addWindow">添加开放时段</SButton>
        <label class="full-width">安排变更理由（公开，不含个人信息）<SInput v-model="scheduleReason" type="textarea" required maxlength="1000" :disabled="saving" /></label>
        <div class="row-actions full-width"><SButton type="submit" variant="primary" :loading="saving">保存开放安排</SButton><SButton v-if="mode==='date'" :disabled="saving || !existingException" @click="saveSchedule(true)">删除日期例外</SButton></div>
      </form>
      <h4>现有日期例外</h4><p v-if="!exceptions.length" class="muted">尚无日期例外，使用星期安排。</p><ul v-else><li v-for="item in exceptions" :key="item.date">{{ item.date }}：{{ item.windows.length ? item.windows.map(window=>`${window.start}–${window.end}`).join('、') : '闭馆' }} <SButton size="sm" :disabled="saving" @click="mode='date';date=item.date;loadSelection()">编辑例外</SButton></li></ul>
      <hr />
      <h3>临时停用区间</h3><p class="muted">停用可跨日；重叠记录独立保留。</p>
      <div class="table-wrap">
        <div class="table-scroll" tabindex="0" aria-label="临时停用记录，可左右滑动">
          <table class="table block-table">
            <thead>
              <tr>
                <SortableTableHeader v-for="column in blockColumns" :key="column.key" :column="column" :sort="blockSort" @sort="sortBlocks" />
                <th scope="col">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="block in sortedBlocks" :key="block.id">
                <td>{{ blockTarget(block) }}</td>
                <td>{{ formatCampusDateTime(block.start_at) }}<br />{{ formatCampusDateTime(block.end_at) }}</td>
                <td>{{ block.reason }}<div v-if="block.cancel_reason">撤销理由：{{ block.cancel_reason }}</div></td>
                <td>{{ block.cancelled ? '已撤销，保留历史' : '生效' }}</td>
                <td>
                  <div v-if="!block.cancelled" class="row-actions">
                    <SButton size="sm" :disabled="saving" @click="editBlock(block)">编辑停用</SButton>
                    <SButton size="sm" :disabled="saving" @click="openCancellation(block)">撤销停用</SButton>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
          <p v-if="!blocks.length" class="muted">暂无临时停用记录。</p>
        </div>
      </div>
      <form v-if="cancellation" class="schedule-form" @submit.prevent="cancelBlock"><label class="full-width">撤销第{{ cancellation.id }}条停用记录的理由<SInput v-model="cancelReason" type="textarea" required maxlength="1000" :disabled="saving" /></label><div class="row-actions"><SButton type="submit" :loading="saving">确认撤销此记录</SButton><SButton :disabled="saving" @click="cancellation=null">保留记录</SButton></div></form>
      <h4>{{ blockId===null ? '新增停用区间' : '编辑停用区间' }}</h4><SButton v-if="blockId!==null" size="sm" :disabled="saving" @click="editBlock()">改为新增</SButton>
      <form class="schedule-form" @submit.prevent="saveBlock"><label class="full-width">停用对象<SSelect v-model="blockForm.seat_id" :options="scopes" :disabled="saving" /></label><label>停用开始（Asia/Shanghai）<SInput v-model="blockForm.start_at" type="datetime-local" required :disabled="saving" /></label><label>停用结束（Asia/Shanghai）<SInput v-model="blockForm.end_at" type="datetime-local" required :disabled="saving" /></label><label class="full-width">停用理由（公开，不含个人信息）<SInput v-model="blockForm.reason" type="textarea" required maxlength="1000" :disabled="saving" /></label><SButton type="submit" variant="primary" :loading="saving">保存停用区间</SButton></form>
    </div>
    <ResourceChangeConfirm ref="changeConfirm" />
  </section>
</template>
<style scoped>
.schedule-management { display:grid; gap:14px; }
.schedule-content { display:grid; gap:14px; }
.schedule-form { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; }
.schedule-form label { display:grid; gap:7px; font-size:var(--fs-caption); color:var(--text-2); }
.full-width { grid-column:1 / -1; }
.window-row { display:flex; gap:12px; align-items:end; }
.window-row label { flex:1; min-width:0; }
.block-table { min-width:750px; }
@media(max-width:560px){ .schedule-form { grid-template-columns:1fr; } .window-row { flex-wrap:wrap; } }
</style>
