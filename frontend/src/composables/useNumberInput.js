import { computed } from 'vue'

export function useNumberInput({ props, emit }) {
  const display = computed(() => String(props.modelValue))

  function clamp(v) {
    return Math.min(props.max, Math.max(props.min, v))
  }
  function commit(e) {
    const parsed = Number(e.target.value)
    if (!Number.isFinite(parsed)) {
      e.target.value = display.value
      return
    }
    const next = clamp(Math.trunc(parsed))
    e.target.value = String(next)
    if (next !== props.modelValue) {
      emit('update:modelValue', next)
      emit('change', next)
    }
  }
  function stepBy(delta) {
    if (props.disabled) return
    const base = Number.isFinite(props.modelValue) ? props.modelValue : props.min
    const next = clamp(base + delta)
    if (next !== props.modelValue) {
      emit('update:modelValue', next)
      emit('change', next)
    }
  }
  function onKeydown(e) {
    if (e.key === 'ArrowUp') { e.preventDefault(); stepBy(props.step) }
    else if (e.key === 'ArrowDown') { e.preventDefault(); stepBy(-props.step) }
  }

  return { display, clamp, commit, stepBy, onKeydown }
}
