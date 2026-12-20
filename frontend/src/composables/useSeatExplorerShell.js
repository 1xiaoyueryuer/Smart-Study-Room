import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { gsap } from 'gsap'
import { feedbackState } from '../components/ui/feedback'

export function useSeatExplorerShell({ props, emit, panel, backdrop, content, snapshot, getSelected }) {
  const Scene = shallowRef(null), error = ref(''), ready = ref(false), closing = ref(false), opening = ref(true), view = ref('overview')
  const canExperience = computed(() => ready.value && props.roomData.room?.enabled && !error.value && getSelected()?.status === 'available' && getSelected()?.matching_windows?.length > 0)
  watch(canExperience, valid => { if (!valid && view.value === 'firstPerson') view.value = 'overview' })
  const busy = computed(() => props.shell.loading || props.shell.submitting || opening.value || closing.value || !!feedbackState.box)
  let sceneLoadFrame = 0
  let animation, ctx, alive = true, restoreFocus, previousOverflow, originalVisibility, background, wasInert, clone
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // Measure the untransformed layout once; never fit/revert the live panel mid-animation.
  function originTransform() {
    const source = props.shell.origin.getBoundingClientRect()
    const width = panel.value.offsetWidth, height = panel.value.offsetHeight
    const overlay = panel.value.parentElement.getBoundingClientRect()
    return { x: source.left - (overlay.left + (overlay.width - width) / 2),
      y: source.top - (overlay.top + (overlay.height - height) / 2),
      scaleX: source.width / width, scaleY: source.height / height }
  }
  function refreshSnapshot() {
    const width = props.shell.origin.offsetWidth, height = props.shell.origin.offsetHeight
    clone = props.shell.origin.cloneNode(true)
    clone.removeAttribute('id'); clone.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'))
    // Preserve the source card's line wrapping and grid layout at both handoff points.
    Object.assign(clone.style, { width: `${width}px`, height: `${height}px`, maxWidth: 'none',
      boxSizing: 'border-box', margin: '0', visibility: 'visible', overflow: 'hidden',
      transformOrigin: '0 0', transform: `scale(${panel.value.clientWidth / width}, ${panel.value.clientHeight / height})` })
    clone.inert = true
    snapshot.value.replaceChildren(clone)
  }
  // Keep module evaluation, model construction and the first WebGL render off the opening tween.
  function finishOpening() {
    opening.value = false
    gsap.set(panel.value, { willChange: 'auto' })
    sceneLoadFrame = requestAnimationFrame(() => {
      sceneLoadFrame = requestAnimationFrame(async () => {
        if (!alive || closing.value) return
        try {
          const module = await import('../components/seat3d/SeatScene.vue')
          if (alive && !closing.value) Scene.value = module.default
        } catch { if (alive && !closing.value) error.value = '3D 资源加载失败，请返回平面图后重试。' }
      })
    })
  }
  function close(force = false) {
    if (closing.value || (!force && props.shell.submitting)) return
    closing.value = true
    cancelAnimationFrame(sceneLoadFrame)
    gsap.set(panel.value, { willChange: 'transform' })
    animation?.kill()
    gsap.killTweensOf([panel.value, content.value, snapshot.value, backdrop.value])
    opening.value = false
    refreshSnapshot()
    const duration = reduced() ? .12 : .45
    ctx.add(() => {
      gsap.to(content.value, { opacity: 0, duration: duration * .55 })
      gsap.to(snapshot.value, { autoAlpha: 1, duration: duration * .65 })
      gsap.to(backdrop.value, { opacity: 0, duration })
      if (props.shell.origin?.isConnected && !reduced()) {
        animation = gsap.to(panel.value, { ...originTransform(), duration, ease: 'power3.inOut', overwrite: 'auto', onComplete: () => emit('closed') })
      } else animation = gsap.to(panel.value, { opacity: 0, duration, onComplete: () => emit('closed') })
    })
  }
  function focusables(root) { return [...root.querySelectorAll('button:not(:disabled), select:not(:disabled), a[href], summary, [tabindex="0"]')].filter(el => el.getClientRects().length) }
  function onKey(e) {
    const top = document.querySelector('.msgbox__panel')
    const root = top || panel.value
    if (!root) return
    if (e.key === 'Escape') {
      if (feedbackState.box) return
      e.preventDefault(); e.stopPropagation(); close()
    }
    if (e.key === 'Tab') {
      const items = focusables(root), first = items[0], last = items.at(-1)
      if (!first) { e.preventDefault(); root.focus(); return }
      if (e.shiftKey && (document.activeElement === first || !root.contains(document.activeElement))) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && (document.activeElement === last || !root.contains(document.activeElement))) { e.preventDefault(); first.focus() }
    }
  }
  watch(() => feedbackState.box, async box => {
    await nextTick()
    if (!alive) return
    const root = box ? document.querySelector('.msgbox__panel') : panel.value
    if (root) (focusables(root)[0] || root).focus({ preventScroll: true })
  })
  function resized() {
    // A resize must not force an unfinished tween to its endpoint.
    if (opening.value || closing.value) return
    panel.value.style.width = ''
    panel.value.style.height = ''
  }
  onMounted(() => {
    restoreFocus = document.activeElement
    previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    background = document.getElementById('app')
    wasInert = background?.inert
    if (background) background.inert = true
    originalVisibility = props.shell.origin.style.visibility
    // Freeze layout dimensions while the visual shell travels between the two rectangles.
    const bounds = panel.value.getBoundingClientRect()
    panel.value.style.width = `${bounds.width}px`
    panel.value.style.height = `${bounds.height}px`
    refreshSnapshot()
    props.shell.origin.style.visibility = 'hidden'
    ctx = gsap.context(() => {}, panel.value)
    ctx.add(() => {
      const duration = reduced() ? .12 : .55
      gsap.set(panel.value, { willChange: 'transform' })
      gsap.set(content.value, { opacity: 0 })
      if (!reduced()) {
        gsap.set(panel.value, originTransform())
        animation = gsap.to(panel.value, { x: 0, y: 0, scaleX: 1, scaleY: 1,
          duration, ease: 'power3.inOut', onComplete: finishOpening })
      } else animation = gsap.from(panel.value, { opacity: 0, duration, onComplete: finishOpening })
      gsap.fromTo(backdrop.value, { opacity: 0 }, { opacity: 1, duration })
      gsap.to(snapshot.value, { autoAlpha: 0, delay: duration * .25, duration: duration * .65 })
      gsap.to(content.value, { opacity: 1, delay: duration * .3, duration: duration * .7 })
    })
    panel.value.focus({ preventScroll: true })
    document.addEventListener('keydown', onKey, true)
    window.addEventListener('resize', resized)
  })
  onBeforeUnmount(() => {
    alive = false; cancelAnimationFrame(sceneLoadFrame); animation?.kill(); ctx?.revert()
    document.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', resized)
    document.body.style.overflow = previousOverflow
    if (background) background.inert = wasInert
    if (props.shell.origin) props.shell.origin.style.visibility = originalVisibility
    restoreFocus?.isConnected && restoreFocus.focus({ preventScroll: true })
  })

  return { Scene, error, ready, closing, opening, view, canExperience, busy, close }
}
