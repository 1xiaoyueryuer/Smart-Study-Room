import { computed, nextTick, ref } from 'vue'
import { usePopover } from '../components/ui/usePopover.js'

export function useSelectController({ props, emit }) {
  const triggerRef = ref(null)
  const popupRef = ref(null)
  const listRef = ref(null)
  const searchRef = ref(null)
  const search = ref('')
  const activeIndex = ref(-1)
  const { open, popupStyle, show, hide, toggle } = usePopover(triggerRef, popupRef)

  const normalized = computed(() =>
    props.options.map((o) => {
      if (props.labelKey && props.valueKey && typeof o === 'object') {
        return { label: String(o[props.labelKey]), value: o[props.valueKey], raw: o }
      }
      return { label: String(o.label), value: o.value, raw: o }
    })
  )

  const selected = computed(() => normalized.value.find((o) => o.value === props.modelValue))
  const displayed = computed(() => {
    const term = search.value.trim().toLowerCase()
    if (!props.searchable || !term) return normalized.value
    return normalized.value.filter(option => [option.label, option.raw?.searchText]
      .some(value => String(value ?? '').toLowerCase().includes(term)))
  })

  function updateSearch(value) {
    search.value = value
    activeIndex.value = displayed.value.length ? 0 : -1
  }

  function prepareOpen() {
    search.value = ''
    activeIndex.value = normalized.value.findIndex(option => option.value === props.modelValue)
    if (props.searchable) nextTick(() => searchRef.value?.querySelector('input')?.focus())
  }

  function onTriggerKeydown(e) {
    if (props.disabled) return
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
      e.preventDefault()
      if (!open.value) {
        show()
        prepareOpen()
      } else if (e.key === 'ArrowDown') {
        move(1)
      }
      return
    }
    if (e.key === 'Escape' && open.value) {
      e.stopPropagation()
      hide()
    }
  }

  function onListKeydown(e) {
    if (e.isComposing) return
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1) }
    else if (e.key === 'Enter') {
      e.preventDefault()
      const option = displayed.value[activeIndex.value]
      if (option) pick(option)
    } else if (e.key === 'Escape') {
      e.stopPropagation()
      hide()
      triggerRef.value?.focus()
    } else if (e.key === 'Tab') {
      hide()
    }
  }

  function move(step) {
    if (!displayed.value.length) return
    const max = displayed.value.length - 1
    activeIndex.value = activeIndex.value < 0 && step < 0 ? 0 : Math.min(max, Math.max(0, activeIndex.value + step))
    nextTick(() => {
      const el = listRef.value?.querySelector('.s-select__option.active')
      el?.scrollIntoView({ block: 'nearest' })
    })
  }

  function onOpen() {
    if (props.disabled) return
    toggle()
    if (open.value) prepareOpen()
  }

  function pick(option) {
    emit('update:modelValue', option.value)
    emit('change', option.value)
    hide()
    nextTick(() => triggerRef.value?.focus())
  }

  function clear(e) {
    e.stopPropagation()
    emit('update:modelValue', null)
    emit('change', null)
  }

  return {
    triggerRef,
    popupRef,
    listRef,
    searchRef,
    search,
    activeIndex,
    open,
    popupStyle,
    normalized,
    selected,
    displayed,
    updateSearch,
    onTriggerKeydown,
    onListKeydown,
    onOpen,
    pick,
    clear
  }
}
