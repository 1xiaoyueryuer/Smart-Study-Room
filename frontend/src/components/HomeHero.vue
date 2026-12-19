<script setup>
defineProps({
  variant: { type: String, default: 'user' },
  subtitle: { type: String, default: '' },
  actions: { type: Array, default: () => [] },
  kpis: { type: Array, default: () => [] }
})
defineEmits(['action'])
</script>

<template>
  <section class="hero-full" :class="{ 'hero-full--admin': variant === 'admin' }">
    <div class="hero-inner">
      <div class="hero-copy">
        <p class="hero-eyebrow" data-page-title>
          <span class="eyebrow-dash" aria-hidden="true" />
          <span>静阅 · 专注空间</span>
        </p>
        <h1 class="hero-title"><slot name="title" /></h1>
        <p class="hero-sub">{{ subtitle }}</p>
      </div>
    </div>
    <div class="hero-bottom">
      <div class="hero-actions">
        <button
          v-for="action in actions"
          :key="action.label"
          type="button"
          class="hero-btn"
          :class="action.outline ? 'hero-btn--outline' : 'hero-btn--solid'"
          @click="$emit('action', action.to)"
        >{{ action.label }}</button>
      </div>
      <div class="hero-kpis">
        <div v-for="kpi in kpis" :key="kpi.label" class="hero-kpi">
          <b :class="{ 'is-text': kpi.text }">{{ kpi.value }}</b>
          <span>{{ kpi.label }}</span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero-full {
  position: relative;
  /* 冲出版心 padding，左右铺到视口边缘 */
  margin: -28px calc(50% - 50vw) 0;
  min-height: clamp(430px, 56vh, 640px);
  padding: 0;
  background: #24322e url('/images/home-hero-room.jpg') center / cover no-repeat;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.hero-full--admin { gap: clamp(28px, 5vh, 56px); }
/* 左侧压暗 + 底部压暗：保证文字、按钮与统计在照片上的可读性 */
.hero-full::before {
  content: '';
  position: absolute;
  inset: 0;
  background:
    linear-gradient(100deg, rgba(6, 14, 16, .72) 0%, rgba(6, 14, 16, .5) 26%, rgba(6, 14, 16, .2) 48%, rgba(6, 14, 16, .04) 66%, transparent 80%),
    linear-gradient(to top, rgba(6, 12, 14, .5) 0%, rgba(6, 12, 14, .16) 22%, transparent 42%);
  pointer-events: none;
}
.hero-inner {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 1560px;
  margin: 0 auto;
  padding: 56px 40px 24px;
}
.hero-copy { max-width: 100%; }
.hero-full .hero-eyebrow { display: flex; align-items: center; gap: 14px; color: rgba(255, 255, 255, .9); font-size: 15px; letter-spacing: .28em; }
.eyebrow-dash { width: 46px; height: 1px; background: rgba(255, 255, 255, .75); flex: 0 0 auto; }
.hero-title {
  margin: 16px 0 16px;
  font-family: var(--font-display);
  font-size: clamp(30px, 4.5vw, 62px);
  font-weight: 700;
  line-height: 1.16;
  letter-spacing: .02em;
  color: #ffffff;
  text-shadow: 0 6px 30px rgba(4, 10, 12, .45);
}
.hero-title-line { display: block; white-space: nowrap; }
.hero-title-gold { color: #fbd266; }
/* 提高优先级，避免被管理员 hero 的同名规则覆盖 */
.hero-full .hero-sub { max-width: 620px; color: rgba(255, 255, 255, .95); font-size: clamp(15px, 1.1vw, 17px); line-height: 1.7; text-shadow: 0 2px 14px rgba(4, 10, 12, .5); }

/* 底部一行：按钮（左）与统计卡（右）同一水平线 */
.hero-bottom {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 1560px;
  margin: 0 auto;
  padding: 0 40px 46px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 28px;
  flex-wrap: wrap;
}
.hero-actions { display: flex; flex-wrap: wrap; gap: 14px; }
.hero-btn {
  all: unset;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 56px;
  padding: 0 40px;
  border-radius: 10px;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: .02em;
  cursor: pointer;
  transition: transform var(--dur-1) var(--ease), background var(--dur-1) var(--ease), border-color var(--dur-1) var(--ease);
}
.hero-btn:focus-visible { outline: 2px solid #f2e6c4; outline-offset: 3px; }
.hero-btn--solid { background: #135e4d; color: #f7f6f0; box-shadow: 0 10px 26px rgba(4, 16, 12, .32); }
.hero-btn--solid:hover { background: #17705b; transform: translateY(-1px); }
.hero-btn--outline { background: transparent; color: #ffffff; border: 1px solid rgba(255, 255, 255, .8); }
.hero-btn--outline:hover { background: rgba(255, 255, 255, .14); transform: translateY(-1px); }

/* 四个统计指标：数字 + 标签，竖线分隔，无卡片底色 */
.hero-kpis { display: flex; align-items: stretch; }
.hero-kpi { min-width: 96px; padding: 0 26px; text-align: center; border-left: 1px solid rgba(255, 255, 255, .32); }
.hero-kpi:first-child { border-left: 0; }
.hero-kpi b { display: block; font-family: var(--font-display); font-size: 34px; font-weight: 600; line-height: 1.1; color: #ffffff; font-variant-numeric: tabular-nums; text-shadow: 0 2px 16px rgba(4, 10, 12, .5); }
/* 文字型指标（如「不适用」）用小一号字号，避免撑开统计条 */
.hero-kpi b.is-text { font-size: 24px; line-height: 1.45; }
.hero-kpi span { display: block; margin-top: 8px; font-size: 13px; color: rgba(255, 255, 255, .85); }

@media (max-width: 1200px) {
  .hero-inner { padding: 44px 28px 18px; }
  .hero-bottom { padding: 0 28px 32px; }
  .hero-kpi { padding: 0 20px; }
}
@media (max-width: 760px) {
  .hero-full { margin: -20px calc(50% - 50vw) 0; min-height: clamp(420px, 62vh, 560px); }
  .hero-inner { padding: 30px 20px 16px; }
  .hero-title { font-size: clamp(26px, 8.2vw, 42px); }
  .hero-bottom { padding: 0 20px 24px; flex-direction: column; align-items: flex-start; gap: 16px; }
  .hero-actions { gap: 10px; }
  .hero-btn { height: 48px; padding: 0 26px; font-size: 16px; }
  .hero-kpis { width: 100%; }
  .hero-kpi { flex: 1 1 0; min-width: 0; padding: 0 10px; }
  .hero-kpi b { font-size: 26px; }
}
</style>
