<script setup>
import { computed } from 'vue'

const props = defineProps({
  column: { type: Object, required: true },
  sort: { type: Object, default: null },
  disabled: Boolean
})
defineEmits(['sort'])

const direction = computed(() => props.sort?.key === props.column.key ? props.sort.direction : null)
const ariaSort = computed(() => direction.value === 'asc' ? 'ascending' : direction.value === 'desc' ? 'descending' : undefined)
const directionLabel = computed(() => direction.value === 'asc' ? '升序' : direction.value === 'desc' ? '降序' : '未排序')
const buttonLabel = computed(() => `${props.column.label}${props.column.sortBy ? `，按${props.column.sortBy}` : ''}，当前${directionLabel.value}，切换排序`)
</script>

<template>
  <th scope="col" :aria-sort="ariaSort">
    <button type="button" class="sort-button" :disabled="disabled" :aria-label="buttonLabel" :title="column.sortBy ? `按${column.sortBy}排序` : undefined" @click="$emit('sort', column.key)">
      {{ column.label }} <span aria-hidden="true">{{ direction === 'asc' ? '↑' : direction === 'desc' ? '↓' : '↕' }}</span>
    </button>
  </th>
</template>

<style scoped>
.sort-button { padding: 0; border: 0; background: transparent; color: inherit; font: inherit; white-space: nowrap; cursor: pointer; }
.sort-button:hover:not(:disabled) { color: var(--primary-active); }
.sort-button:focus-visible { outline: 2px solid var(--primary); outline-offset: 3px; border-radius: 2px; }
.sort-button:disabled { cursor: default; opacity: .7; }
.sort-button span { margin-left: 3px; color: var(--text-3); font-size: .9em; }
th[aria-sort] .sort-button span { color: var(--primary-active); }
</style>
