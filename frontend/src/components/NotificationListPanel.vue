<script setup>
import AppIcon from './AppIcon.vue'
import SButton from './ui/SButton.vue'
import SBanner from './ui/SBanner.vue'
import SEmpty from './ui/SEmpty.vue'
import RecordPageControls from './RecordPageControls.vue'
import { formatCampusDateTime } from '../composables/campusDateTime.js'
import { notificationContent, restrictionNoticeOf } from '../composables/notificationPage.js'

defineProps({
  categories: { type: Array, default: () => [] },
  category: { type: String, default: 'all' },
  unreadCount: { type: Number, default: 0 },
  busy: Boolean,
  loading: Boolean,
  visibleItems: { type: Array, default: () => [] },
  selected: { type: Object, default: null },
  error: { type: String, default: '' },
  typeMeta: { type: Object, required: true },
  snapshot: { type: Object, default: null },
  snapshotQuery: { type: Object, default: null },
  currentCategoryLoaded: Boolean
})
defineEmits(['select-category', 'select-item', 'reload', 'page'])
</script>

<template>
  <section class="card notif-list-panel">
    <nav class="notif-tabs" aria-label="消息分类">
      <button v-for="tab in categories" :key="tab.key" type="button" :class="{active: category===tab.key}" :disabled="busy" :title="tab.title || tab.label" @click="$emit('select-category', tab.key)">
        {{ tab.label }}<span v-if="tab.key==='unread'&&unreadCount" class="tab-count">{{ unreadCount }}</span>
      </button>
    </nav>
    <p v-if="loading" role="status">正在加载消息…</p>
    <ul v-else class="msg-list">
      <li v-for="item in visibleItems" :key="item.id">
        <button type="button" class="msg-entry" :class="{active: selected?.id===item.id, unread: !item.is_read}" @click="$emit('select-item', item)">
          <span class="msg-icon" :style="{background:typeMeta[item.type]?.bg||'var(--surface-3)',color:typeMeta[item.type]?.color||'var(--text-2)'}"><AppIcon name="notification-empty" :size="18"/></span>
          <span class="msg-copy">
            <b>{{ item.title }}</b>
            <small>{{ restrictionNoticeOf(item)?.reason || notificationContent(item) }}</small>
          </span>
          <span class="msg-side"><time>{{ formatCampusDateTime(item.created_at) }}</time><i v-if="!item.is_read" class="dot" aria-label="未读"/></span>
        </button>
      </li>
    </ul>
    <SEmpty v-if="!loading && !visibleItems.length && !error" icon="inbox" description="该分类暂无消息"/>
    <SBanner v-if="error" type="error" title="暂时无法加载消息"><SButton size="sm" :disabled="busy" @click="$emit('reload')">重新加载消息</SButton></SBanner>
    <RecordPageControls v-if="currentCategoryLoaded" :snapshot="snapshot" :query="snapshotQuery" :fields="[]" :disabled="busy||loading" @page="$emit('page', $event)"/>
  </section>
</template>

<style scoped>
.notif-list-panel { display: flex; flex-direction: column; min-width: 0; height: 100%; }
.notif-tabs { display: flex; flex-wrap: nowrap; gap: 4px; padding-bottom: 12px; border-bottom: 1px solid var(--hairline); margin-bottom: 10px; }
.notif-tabs button {
  all: unset;
  flex: 1 1 0;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 7px 6px;
  border-radius: var(--r-md);
  color: var(--text-2);
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;
}
.notif-tabs button:hover { background: var(--surface-2); color: var(--text-1); }
.notif-tabs button.active { background: var(--primary-weak); color: var(--primary-active); font-weight: 600; }
.tab-count { min-width: 17px; height: 17px; padding: 0 5px; border-radius: var(--r-full); background: var(--red); color: #fff; font-size: 10px; display: inline-grid; place-items: center; }
.msg-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; overflow-y: auto; min-height: 0; flex: 1 1 auto; }
.msg-entry {
  all: unset;
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr) auto;
  gap: 11px;
  align-items: start;
  width: 100%;
  box-sizing: border-box;
  padding: 12px 13px;
  border: 1px solid transparent;
  border-radius: var(--r-lg);
  cursor: pointer;
  transition: background var(--dur-1) var(--ease), border-color var(--dur-1) var(--ease);
}
.msg-entry:hover { background: var(--surface-2); }
.msg-entry.active { background: var(--primary-faint); border-color: var(--primary-weak); }
.msg-entry.unread { border-color: var(--border); }
.msg-icon { width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; }
.msg-copy { min-width: 0; }
.msg-copy b { display: block; color: var(--text-1); font-size: 14px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.msg-copy small { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; color: var(--text-3); font-size: 11px; line-height: 1.55; margin-top: 3px; }
.msg-side { display: flex; flex-direction: column; align-items: flex-end; gap: 5px; }
.msg-side time { color: var(--text-4); font-size: 10px; white-space: nowrap; }
.dot { width: 7px; height: 7px; border-radius: 50%; background: var(--red); }
@media (max-width: 960px) {
  .notif-list-panel { max-height: none; }
}
</style>
