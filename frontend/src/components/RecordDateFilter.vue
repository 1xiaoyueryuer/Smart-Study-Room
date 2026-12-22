<script setup>
import { useId } from 'vue'
import SDatePicker from './ui/SDatePicker.vue'
import { useRecordDateFilter } from '../composables/useRecordDateFilter.js'

const props = defineProps({
  modelValue: { type: String, default: '' },
  label: { type: String, required: true },
  disabled: Boolean
})
const emit = defineEmits(['update:modelValue', 'validity-change'])

const labelId = useId()
const errorId = useId()
const { parts,draft,dateValue,error,publishDate,updatePart,chooseDate }=useRecordDateFilter({props,emit})
</script>

<template>
  <div class="record-date-filter">
    <div :id="labelId">{{ label }}</div>
    <div class="record-date-filter__parts" role="group" :aria-labelledby="labelId">
      <label v-for="(part, index) in parts" :key="part.label" class="record-date-filter__part">
        <input
          type="text"
          inputmode="numeric"
          autocomplete="off"
          class="record-date-filter__input"
          :aria-label="`${label}${part.label}`"
          :aria-invalid="error ? true : undefined"
          :aria-describedby="error ? errorId : undefined"
          :value="draft[index]"
          :maxlength="part.length"
          :disabled="disabled"
          @input="updatePart(index, part.length, $event)"
        />
        <span>{{ part.label }}</span>
      </label>
      <SDatePicker :model-value="modelValue" :dialog-title="label" :disabled="disabled" @change="chooseDate"/>
    </div>
    <p v-if="error" :id="errorId" class="record-date-filter__error">{{ error }}</p>
  </div>
</template>

<style scoped>
.record-date-filter {
  position: relative;
}

.record-date-filter__parts {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) repeat(2, minmax(0, 1fr)) auto;
  align-items: center;
  gap: 6px;
}

.record-date-filter__part {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  white-space: nowrap;
}

.record-date-filter__input {
  width: 100%;
  min-width: 0;
  height: 36px;
  padding: 0 3px;
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--surface);
  color: var(--text-1);
  text-align: center;
  font-variant-numeric: tabular-nums;
  transition: border-color var(--dur-1) var(--ease), box-shadow var(--dur-1) var(--ease);
}

.record-date-filter__input:hover:not(:disabled) {
  border-color: var(--border-strong);
}

.record-date-filter__input:focus-visible {
  outline: none;
  border-color: var(--primary);
  box-shadow: var(--ring);
}

.record-date-filter__input:disabled {
  background: var(--surface-3);
  opacity: .7;
}

.record-date-filter__error {
  position: absolute;
  inset-block-start: 100%;
  line-height: 1.25;
  color: var(--red-strong);
  font-size: var(--fs-caption);
}
</style>
