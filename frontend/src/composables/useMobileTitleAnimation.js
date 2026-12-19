import { nextTick, watch } from 'vue'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

export function useMobileTitleAnimation({ route, contentRef, mobilePageTitle, mobileTitleProgress }) {
  let titleMedia = null

  function cleanup() {
    titleMedia?.revert()
    titleMedia = null
    mobileTitleProgress.value = 0
  }

  function setup() {
    cleanup()
    const scroller = contentRef.value
    const heading = scroller?.querySelector('[data-page-title]')
    if (!scroller || !heading) return
    mobilePageTitle.value = heading.querySelector('h1')?.textContent?.trim() || heading.textContent?.trim() || route.meta?.title || ''

    titleMedia = gsap.matchMedia()
    titleMedia.add(
      {
        isNarrow: '(max-width: 1024px)',
        reduceMotion: '(prefers-reduced-motion: reduce)'
      },
      (context) => {
        const { isNarrow, reduceMotion } = context.conditions
        if (!isNarrow) return

        if (reduceMotion) {
          const trigger = ScrollTrigger.create({
            trigger: heading,
            scroller,
            start: 'top 66px',
            onEnter: () => {
              gsap.set(heading, { autoAlpha: 0, y: 0 })
              mobileTitleProgress.value = 1
            },
            onLeaveBack: () => {
              gsap.set(heading, { autoAlpha: 1, y: 0 })
              mobileTitleProgress.value = 0
            }
          })
          return () => trigger.kill()
        }

        const tween = gsap.fromTo(
          heading,
          { autoAlpha: 1, y: 0 },
          {
            autoAlpha: 0,
            y: -12,
            ease: 'none',
            scrollTrigger: {
              trigger: heading,
              scroller,
              start: 'top 86px',
              end: 'top 46px',
              scrub: 0.18,
              invalidateOnRefresh: true,
              onUpdate: (self) => { mobileTitleProgress.value = self.progress }
            }
          }
        )
        return () => tween.kill()
      },
      scroller
    )
    ScrollTrigger.refresh()
  }

  watch(() => route.fullPath, async () => {
    cleanup()
    mobilePageTitle.value = ''
    if (contentRef.value) contentRef.value.scrollTop = 0
    await nextTick()
    setup()
  })

  return { setup, cleanup }
}
