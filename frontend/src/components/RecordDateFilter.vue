<script setup>
import SDatePicker from './ui/SDatePicker.vue'
import { useRecordDateFilter } from '../composables/useRecordDateFilter.js'

const props = defineProps({
  modelValue: { type: String, default: '' },
  label: { type: String, required: true },
  asDialog: Boolean,
  disabled: Boolean
})
const emit = defineEmits(['update:modelValue', 'validity-change'])

const { chooseDate } = useRecordDateFilter({ props, emit })
</script>

<template>
  <div class="record-date-filter">
    <span>{{ label }}</span>
    <SDatePicker
      :model-value="modelValue"
      :placeholder="`选择${label}`"
      :accessible-label="modelValue ? `${label}：${modelValue}` : `选择${label}`"
      :dialog-title="asDialog ? label : ''"
      :disabled="disabled"
      clearable
      @change="chooseDate"
    />
  </div>
</template>

<style scoped>
.record-date-filter {
  display: grid;
  gap: 8px;
  min-width: 0;
}
</style>
