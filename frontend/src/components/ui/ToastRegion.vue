<script setup>
import { feedbackState, dismissToast } from './feedback'
</script>

<template>
  <Teleport to="body">
    <TransitionGroup name="s-toast" tag="div" class="toast-region" aria-live="polite">
      <div v-for="t in feedbackState.toasts" :key="t.id" class="toast" :class="`toast--${t.type}`" @click="dismissToast(t.id)">
        <svg class="toast__icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <template v-if="t.type === 'success'">
            <path d="M4.5 12.5a7.5 7.5 0 1 0 15 0 7.5 7.5 0 1 0-15 0Z" stroke-width="1.7" />
            <path d="m8.7 12.1 2.1 2.1 4.7-4.8" />
          </template>
          <template v-else-if="t.type === 'error'">
            <path d="M4.5 12.5a7.5 7.5 0 1 0 15 0 7.5 7.5 0 1 0-15 0Z" stroke-width="1.7" />
            <path d="M9 9l6 6M15 9l-6 6" />
          </template>
          <template v-else-if="t.type === 'warning'">
            <path d="M12 3.5 21 19H3L12 3.5Z" stroke-width="1.7" />
            <path d="M12 8.2v5.5M12 16.7v.1" />
          </template>
          <template v-else>
            <path d="M4.5 12.5a7.5 7.5 0 1 0 15 0 7.5 7.5 0 1 0-15 0Z" stroke-width="1.7" />
            <path d="M12 10.5v5M12 7.4v.1" />
          </template>
        </svg>
        <span class="toast__content">{{ t.content }}</span>
      </div>
    </TransitionGroup>
  </Teleport>
</template>

<style scoped>
/* =============== Toast =============== */
.toast-region {
  position: fixed;
  top: 18px;
  left: 50%;
  transform: translateX(-50%);
  z-index: var(--z-message);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
}

.toast {
  display: flex;
  align-items: center;
  gap: 9px;
  max-width: min(88vw, 480px);
  padding: 9px 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r-full);
  box-shadow: var(--shadow-3);
  font-size: var(--fs-body-sm);
  color: var(--text-1);
  cursor: pointer;
  pointer-events: auto;
}

.toast__content {
  line-height: 1.5;
}

.toast__icon {
  flex: 0 0 auto;
}

.toast--success .toast__icon { color: var(--green); }
.toast--error   .toast__icon { color: var(--red); }
.toast--warning .toast__icon { color: var(--amber); }
.toast--info    .toast__icon { color: var(--primary); }

.s-toast-enter-active,
.s-toast-leave-active {
  transition: opacity var(--dur-2) var(--ease), transform var(--dur-2) var(--ease-out);
}

.s-toast-enter-from {
  opacity: 0;
  transform: translateY(-10px) scale(.97);
}

.s-toast-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(.97);
}

.s-toast-move {
  transition: transform var(--dur-3) var(--ease-out);
}
</style>
