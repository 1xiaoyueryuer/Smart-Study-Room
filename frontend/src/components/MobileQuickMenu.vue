<script setup>
import { ref } from 'vue'
import AppIcon from './AppIcon.vue'
import HeaderPanel from './HeaderPanel.vue'

defineProps({
  menus: { type: Array, default: () => [] }
})
defineEmits(['toggle', 'navigate'])
const quickMenu = ref(null)
function close() {
  quickMenu.value?.close()
}
defineExpose({ close })
</script>

<template>
  <HeaderPanel ref="quickMenu" title="快捷导航" icon="more" :width="228" @toggle="$emit('toggle', $event)">
    <nav class="quick-menu-list">
      <button v-for="item in menus" :key="item.index" type="button" class="quick-menu-item" @click="$emit('navigate', item.index)">
        <span class="quick-menu-icon"><AppIcon :name="item.icon" :size="19" /></span>
        <span>{{ item.title }}</span>
      </button>
    </nav>
  </HeaderPanel>
</template>

<style scoped>
.quick-menu-list {
  overflow: visible;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.quick-menu-item {
  appearance: none;
  width: 100%;
  min-height: 42px;
  padding: 5px 8px;
  display: flex;
  align-items: center;
  gap: 9px;
  border: 0;
  border-radius: var(--r-md);
  background: transparent;
  color: var(--text-2);
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  white-space: nowrap;
  transition: color .14s ease, background .14s ease;
}
.quick-menu-item:hover {
  color: var(--text-1);
  background: var(--surface-hover);
}
.quick-menu-item:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
.quick-menu-icon {
  width: 30px;
  height: 30px;
  flex: 0 0 30px;
  display: grid;
  place-items: center;
  border-radius: var(--r-md);
  background: var(--surface-3);
}
</style>
