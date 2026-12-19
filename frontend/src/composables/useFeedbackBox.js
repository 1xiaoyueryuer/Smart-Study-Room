import { nextTick, ref, watch } from 'vue'

export function useFeedbackBox({ feedbackState, resolveBox, rejectBox, useDialogFocus, panelRef, getInputRef }) {
  const { trap } = useDialogFocus(() => Boolean(feedbackState.box), panelRef)
  const promptValue = ref('')
  const promptError = ref('')

  watch(
    () => feedbackState.box?.id,
    () => {
      promptError.value = ''
      if (feedbackState.box?.mode === 'prompt') {
        promptValue.value = feedbackState.box.inputValue
        nextTick(() => getInputRef()?.querySelector('input')?.focus())
      }
    }
  )

  function validate() {
    const box = feedbackState.box
    if (box?.inputPattern && !box.inputPattern.test(promptValue.value)) {
      promptError.value = box.inputErrorMessage
      return false
    }
    promptError.value = ''
    return true
  }

  function onConfirm() {
    const box = feedbackState.box
    if (!box) return
    if (box.mode === 'prompt') {
      if (!validate()) return
      resolveBox(box, { value: promptValue.value })
    } else {
      resolveBox(box)
    }
  }

  function onCancel() {
    const box = feedbackState.box
    if (box) rejectBox(box)
  }

  function onInputKeydown(e) {
    if (e.key === 'Enter') {
      e.preventDefault()
      onConfirm()
    }
  }

  function onBoxKeydown(e) {
    trap(e)
    if (e.key === 'Escape') {
      e.stopPropagation()
      onCancel()
    }
  }

  const boxIcons = {
    success: { d: 'm8.7 12.1 2.1 2.1 4.7-4.8', cls: 'icon-success' },
    info: { d: 'M12 10.5v5M12 7.4v.1', cls: 'icon-info' },
    warning: { d: 'M12 8.2v5.5M12 16.7v.1', cls: 'icon-warning' },
    error: { d: 'M9 9l6 6M15 9l-6 6', cls: 'icon-error' }
  }

  return {
    promptValue, promptError, onConfirm, onCancel, onInputKeydown, onBoxKeydown, boxIcons
  }
}
