<script setup>
import SBanner from './ui/SBanner.vue'
import SButton from './ui/SButton.vue'
import SEmpty from './ui/SEmpty.vue'
import RecordPageControls from './RecordPageControls.vue'

defineProps({
  list: { type: Object, required: true },
  presentation: { type: Object, required: true },
  paging: { type: Object, required: true }
})
defineEmits(['select-category', 'reload', 'select-item', 'page'])
</script>

<template>
  <section class="card list-panel">
    <nav class="complaint-tabs" aria-label="求助类型">
      <button v-for="tab in list.categories" :key="tab.key" type="button" :class="{active: list.category === tab.key}" :disabled="list.loading" @click="$emit('select-category', tab.key)">{{ tab.label }}</button>
    </nav>
    <SBanner v-if="list.error" type="error" title="暂时无法加载求助记录"><SButton size="sm" @click="$emit('reload')">重新加载记录</SButton></SBanner>
    <p v-if="list.loading" role="status">正在加载求助记录…</p>
    <ul v-if="!list.loading" class="ticket-list">
      <li v-for="item in list.visibleItems" :key="item.id">
        <button type="button" class="ticket-item" :class="{active: list.selectedId === item.id}" @click="$emit('select-item', item)">
          <span class="ticket-top">
            <span class="pill" :class="item.status === 'closed' ? 'pill-success' : item.status === 'submitted' ? 'pill-neutral' : 'pill-warning'">{{ presentation.statuses[item.status] || item.status }}</span>
            <b class="ticket-code">{{ presentation.complaintNumber(item.id) }}</b>
          </span>
          <b class="ticket-title">{{ presentation.titleOf(item) }}</b>
          <small class="ticket-meta">{{ presentation.categoryOf(item) }} · {{ presentation.roomOf(item) }}</small>
          <small class="ticket-time">提交时间 {{ presentation.timeOf(item) }}</small>
        </button>
      </li>
    </ul>
    <SEmpty v-if="list.loaded && !list.loading && !list.error && !list.visibleItems.length" description="该分类暂无记录，可新建求助" />
    <RecordPageControls :snapshot="paging.snapshot" :query="paging.snapshotQuery" :fields="paging.fields" :disabled="list.loading" @page="$emit('page', $event)" />
  </section>
</template>

<style scoped>
.list-panel { display: flex; flex-direction: column; min-width: 0; }
.complaint-tabs { display: flex; flex-wrap: wrap; gap: 4px; padding-bottom: 12px; border-bottom: 1px solid var(--hairline); margin-bottom: 10px; }
.complaint-tabs button {
  all: unset;
  padding: 7px 12px;
  border-radius: var(--r-md);
  color: var(--text-2);
  font-size: var(--fs-body-sm);
  cursor: pointer;
  white-space: nowrap;
}
.complaint-tabs button:hover { background: var(--surface-2); color: var(--text-1); }
.complaint-tabs button.active { background: var(--primary-weak); color: var(--primary-active); font-weight: 600; }
.ticket-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; overflow-y: auto; min-height: 0; flex: 1 1 auto; }
.ticket-item {
  all: unset;
  display: grid;
  gap: 6px;
  width: 100%;
  box-sizing: border-box;
  padding: 14px 15px;
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--surface);
  cursor: pointer;
  transition: border-color var(--dur-1) var(--ease), background var(--dur-1) var(--ease), transform var(--dur-1) var(--ease);
}
.ticket-item:hover { border-color: var(--border-strong); transform: translateY(-1px); }
.ticket-item.active { border-color: var(--primary); background: var(--primary-faint); }
.ticket-item b { color: var(--text-1); font-size: 15px; font-weight: 600; line-height: 1.45; }
.ticket-item small { color: var(--text-3); font-size: 11px; line-height: 1.5; }
/* 参考图排版：状态与单号同一行（左右分布），标题、分类·位置、时间各占一行 */
.ticket-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.ticket-item .ticket-top .pill { justify-self: auto; }
.ticket-item .ticket-code { color: var(--text-3); font-size: 11.5px; font-weight: 600; font-variant-numeric: tabular-nums; letter-spacing: .02em; }
.ticket-item .ticket-title { color: var(--text-1); font-size: 15px; font-weight: 700; line-height: 1.45; }
.ticket-item .ticket-meta { color: var(--text-2); font-size: 12px; }
.ticket-item .ticket-time { color: var(--text-3); font-size: 11px; font-variant-numeric: tabular-nums; }
</style>
