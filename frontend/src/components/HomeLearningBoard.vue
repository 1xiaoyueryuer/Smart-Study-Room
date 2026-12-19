<script setup>
defineProps({
  loading: Boolean,
  error: { type: String, default: '' },
  items: { type: Array, default: () => [] },
  statusText: { type: Function, required: true },
  timeText: { type: Function, required: true }
})
</script>

<template>
  <aside class="board" aria-label="我的学习安排">
    <div class="board-surface">
      <div class="board-head">
        <h3>
          <svg class="board-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M8 3v4M16 3v4M3 11h18" /></svg>
          <span>我的学习安排</span>
        </h3>
        <RouterLink to="/mine" class="board-link">全部历史 ›</RouterLink>
      </div>
      <p v-if="loading" class="board-hint">正在读取本人预约…</p>
      <p v-else-if="error" class="board-hint">{{ error }}</p>
      <ul v-else-if="items.length" class="board-list">
        <li v-for="row in items.slice(0, 3)" :key="row.id">
          <RouterLink v-if="row.status === 'pending'" :to="`/mine/${row.id}/checkin`" class="board-item">
            <b>{{ row.room_name }} · {{ row.seat_no }}</b>
            <small>{{ timeText(row) }}</small>
            <em>{{ statusText(row) }}</em>
          </RouterLink>
          <RouterLink v-else :to="'/mine'" class="board-item">
            <b>{{ row.room_name }} · {{ row.seat_no }}</b>
            <small>{{ timeText(row) }}</small>
            <em>{{ statusText(row) }}</em>
          </RouterLink>
        </li>
      </ul>
      <template v-else>
        <p class="board-hint">今天还没有安排学习</p>
        <RouterLink to="/booking" class="board-cta">去选座</RouterLink>
      </template>
    </div>
  </aside>
</template>

<style scoped>
.board { position: absolute; top: 46px; right: max(40px, calc((100% - 1560px) / 2 + 40px)); width: 372px; z-index: 3; }
.board-surface {
  padding: 22px 24px;
  border-radius: 16px;
  background: #22473a;
  box-shadow: 0 18px 40px rgba(4, 14, 10, .35);
  color: #e9f1ea;
}
.board-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.board-head h3 { display: flex; align-items: center; gap: 9px; margin: 0; font-size: 19px; font-weight: 700; letter-spacing: .02em; color: #f4f8f2; }
.board-icon { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; flex: 0 0 auto; }
.board-link { color: rgba(226, 238, 226, .78); font-size: 12.5px; text-decoration: none; white-space: nowrap; }
.board-link:hover { color: #ffffff; }
.board-hint { margin: 16px 0 0; color: rgba(226, 238, 226, .82); font-size: 14px; }
.board-list { list-style: none; margin: 16px 0 0; padding: 0; display: grid; gap: 9px; }
.board-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 3px 10px;
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(255, 255, 255, .07);
  color: #eaf2e9;
  text-decoration: none;
}
.board-item:hover { background: rgba(255, 255, 255, .13); }
.board-item b { font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.board-item em { font-style: normal; font-size: 11.5px; color: #cfe3cf; white-space: nowrap; }
.board-item small { grid-column: 1 / -1; font-size: 12px; color: #b2c4b2; font-variant-numeric: tabular-nums; }
.board-cta { display: inline-block; margin-top: 16px; padding: 8px 18px; border-radius: 999px; background: #f2f0e3; color: #1e3a2d; font-size: 13px; font-weight: 600; text-decoration: none; }
.board-cta:hover { background: #ffffff; }

@media (max-width: 1200px) {
  .board { position: static; width: auto; max-width: 420px; margin: 18px 0 0 auto; }
}
</style>
