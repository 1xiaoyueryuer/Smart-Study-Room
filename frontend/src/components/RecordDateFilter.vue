<script setup>
import { watch } from 'vue'
import SDatePicker from './ui/SDatePicker.vue'

const props = defineProps({
  modelValue: { type: String, default: '' },
  label: { type: String, required: true },
  disabled: Boolean
})
const emit = defineEmits(['update:modelValue', 'validity-change'])

function isValidDate(value) {
  if (!value) return true
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function chooseDate(value) {
  const valid = isValidDate(value)
  emit('validity-change', valid)
  if (valid) emit('update:modelValue', value)
}

watch(() => props.modelValue, value => emit('validity-change', isValidDate(value)), { immediate: true })
</script>

<template>
  <div class="record-date-filter">
    <span>{{ label }}</span>
    <SDatePicker :model-value="modelValue" :placeholder="`选择${label}`" :dialog-title="label" :disabled="disabled" @change="chooseDate" />
  </div>
</template>

<style scoped>
.record-date-filter {
  display: grid;
  gap: 8px;
  min-width: 0;
}
</style>
