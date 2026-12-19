<script setup>
import { computed } from 'vue'

const props = defineProps({
  zones: { type: Array, required: true },
  mode: { type: String, default: 'user' }
})
defineEmits(['manage'])

const meta = computed(() => props.mode === 'admin' ? '按开放时间管理自习室' : '按开放时间选择学习空间')
</script>

<template>
  <section class="zone-section">
    <div class="zone-head">
      <h3>自习室列表</h3>
      <span class="zone-head-meta">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
        {{ meta }}
      </span>
    </div>
    <div class="zone-grid">
      <article v-for="z in zones" :key="z.key" class="zone-card">
        <img class="zone-photo" :src="z.img" alt="" aria-hidden="true" />
        <div class="zone-body">
          <h4>{{ z.name }}</h4>
          <button v-if="mode === 'admin'" type="button" class="zone-cta" @click="$emit('manage')">去管理</button>
          <RouterLink v-else class="zone-cta" :to="{ name: 'booking', query: { zone: z.key } }" :aria-label="`预约${z.name}`">去预约</RouterLink>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.zone-section { margin-bottom: 26px; }
.zone-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 0 2px 18px; }
.zone-head h3 { display: flex; align-items: center; margin: 0; font-size: 26px; font-weight: 700; color: var(--text-1); font-family: var(--font-display); }
.zone-head h3::before { content: ''; width: 6px; height: 26px; border-radius: 3px; background: var(--primary); margin-right: 14px; flex: 0 0 auto; }
.zone-head-meta { display: inline-flex; align-items: center; gap: 7px; color: var(--text-2); font-size: 13px; }
.zone-head-meta svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.zone-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px; }
.zone-card { background: #ffffff; border: 0; border-radius: 16px; overflow: hidden; box-shadow: 0 6px 20px rgba(30, 50, 44, .08); transition: transform var(--dur-2) var(--ease), box-shadow var(--dur-2) var(--ease); }
.zone-card:hover { transform: translateY(-3px); box-shadow: 0 12px 28px rgba(30, 50, 44, .14); }
.zone-photo { display: block; width: 100%; aspect-ratio: 16 / 10; object-fit: cover; }
.zone-body { padding: 14px 18px; display: flex; flex-direction: row; align-items: center; justify-content: space-between; gap: 12px; }
.zone-body h4 { margin: 0; font-size: 22px; font-weight: 700; color: #1b2724; font-family: var(--font-display); }
.zone-cta { all: unset; padding: 8px 20px; border-radius: 999px; background: #135e4d; color: #f6f7f1; font-size: 14px; font-weight: 600; cursor: pointer; transition: background var(--dur-1) var(--ease); }
.zone-cta:hover { background: #17705b; }
.zone-cta:focus-visible { outline: 2px solid #135e4d; outline-offset: 3px; }

@media (max-width: 1200px) {
  .zone-grid { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 760px) {
  .zone-grid { grid-template-columns: 1fr; }
  .zone-head h3 { font-size: 22px; }
}
</style>
