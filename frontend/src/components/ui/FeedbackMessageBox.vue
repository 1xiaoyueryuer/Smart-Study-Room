<script setup>
import { ref } from 'vue'
import { useDialogFocus } from '../../composables/useDialogFocus'
import SButton from './SButton.vue'
import SInput from './SInput.vue'
import {
  feedbackState, resolveBox, rejectBox
} from './feedback'
import { useFeedbackBox } from '../../composables/useFeedbackBox.js'

const inputRef = ref(null)
const panelRef = ref(null)
const {
  promptValue,promptError,onConfirm,onCancel,onInputKeydown,onBoxKeydown,boxIcons
}=useFeedbackBox({
  feedbackState,resolveBox,rejectBox,useDialogFocus,panelRef,getInputRef:()=>inputRef.value
})
</script>

<template>
  <Teleport to="body">
    <!-- 确认 / 输入弹窗 -->
    <Transition name="s-msgbox">
      <div
        v-if="feedbackState.box"
        class="msgbox"
        role="alertdialog"
        aria-modal="true"
        :aria-label="feedbackState.box.title"
        @keydown="onBoxKeydown"
      >
        <div class="msgbox__backdrop" @pointerdown="onCancel" />
        <div ref="panelRef" tabindex="-1" class="msgbox__panel">
          <div class="msgbox__head">
            <span class="msgbox__icon" :class="boxIcons[feedbackState.box.type]?.cls" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path :d="boxIcons[feedbackState.box.type]?.d" />
              </svg>
            </span>
            <h3 class="msgbox__title">{{ feedbackState.box.title }}</h3>
          </div>
          <component :is="feedbackState.box.contentNode" v-if="feedbackState.box.contentNode" />
          <p v-else class="msgbox__content">{{ feedbackState.box.content }}</p>

          <div v-if="feedbackState.box.mode === 'prompt'" ref="inputRef" class="msgbox__input">
            <SInput
              v-model="promptValue"
              :aria-invalid="!!promptError"
              :placeholder="feedbackState.box.inputPlaceholder"
              @keydown="onInputKeydown"
              @input="promptError = ''"
            />
            <div v-if="promptError" class="msgbox__error">{{ promptError }}</div>
          </div>

          <div class="msgbox__actions">
            <SButton variant="secondary" @click="onCancel">{{ feedbackState.box.cancelText }}</SButton>
            <SButton
              :variant="feedbackState.box.type === 'warning' || feedbackState.box.type === 'error' ? 'danger' : 'primary'"
              @click="onConfirm"
            >
              {{ feedbackState.box.confirmText }}
            </SButton>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
/* =============== MessageBox =============== */
.msgbox {
  position: fixed;
  inset: 0;
  z-index: var(--z-message);
  display: grid;
  place-items: center;
  padding: 24px;
}

.msgbox__backdrop {
  position: absolute;
  inset: 0;
  background: rgba(23, 32, 54, .5);
  backdrop-filter: blur(3px);
}

.msgbox__panel {
  position: relative;
  width: 400px;
  max-width: calc(100vw - 24px);
  max-height: calc(100vh - 48px);
  overflow-y: auto;
  background: var(--surface);
  border-radius: var(--r-xl);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-4);
  padding: 22px 24px;
}

.msgbox__head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}

.msgbox__title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.msgbox__icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: var(--r-md);
  flex: 0 0 auto;
}

.icon-success { background: var(--green-weak); color: var(--green); }
.icon-info    { background: var(--primary-weak); color: var(--primary); }
.icon-warning { background: var(--amber-weak); color: var(--amber); }
.icon-error   { background: var(--red-weak); color: var(--red); }

.msgbox__content {
  font-size: var(--fs-body-sm);
  color: var(--text-2);
  line-height: 1.7;
  white-space: pre-line;
  margin: 0 0 18px;
}

.msgbox__input {
  margin: -6px 0 18px;
}

.msgbox__error {
  margin-top: 6px;
  font-size: var(--fs-caption);
  color: var(--red-strong);
}

.msgbox__actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.s-msgbox-enter-active,
.s-msgbox-leave-active {
  transition: opacity var(--dur-2) var(--ease);
}

.s-msgbox-enter-active .msgbox__panel,
.s-msgbox-leave-active .msgbox__panel {
  transition: transform var(--dur-3) var(--ease-out), opacity var(--dur-2) var(--ease);
}

.s-msgbox-enter-from,
.s-msgbox-leave-to {
  opacity: 0;
}

.s-msgbox-enter-from .msgbox__panel,
.s-msgbox-leave-to .msgbox__panel {
  transform: translateY(10px) scale(.98);
  opacity: 0;
}
</style>
