<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import HeaderPanel from './HeaderPanel.vue'
import { usePageHelp } from '../composables/usePageHelp.js'

defineProps({ title: String })
const panel = ref(null)
const { narrow, isHelpOpen, start, stop } = usePageHelp({
  getMedia: () => window.matchMedia('(max-width: 1024px)'),
  getPanel: () => panel.value
})
onMounted(start)
onUnmounted(stop)
</script>

<template>
  <Teleport to="body" :disabled="!narrow">
    <div class="page-help" :class="{ 'page-help-mobile': narrow, 'has-expanded-panel': isHelpOpen }">
      <HeaderPanel ref="panel" :title="title" @toggle="isHelpOpen = $event"><slot /></HeaderPanel>
    </div>
  </Teleport>
</template>

<style scoped>
.page-help { position: absolute; right: 0; top: 0; z-index: 26; }
.page-help-mobile { position: fixed; top: 11px; right: 66px; z-index: 30; --panel-available: calc(100vw - 82px); }
.page-help-mobile.has-expanded-panel,
.page-help-mobile:has(.is-expanded) { z-index: 35; }
</style>
