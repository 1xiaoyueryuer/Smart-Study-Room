<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { complaintStatuses } from '../composables/complaintForm.js'
import { publicComplaintCategories } from '../composables/complaintVisibility.js'
import ProtectedAttachment from './ProtectedAttachment.vue'
import { useLazyVisibility } from '../composables/useLazyVisibility.js'

const props = defineProps({
  content: { type: Object, required: true },
  media: { type: Object, required: true }
})
const card = ref(null)
const { visible: photosVisible, start, stop } = useLazyVisibility({
  preview: props.media.preview,
  createObserver: callback => {
    if (typeof IntersectionObserver !== 'function') return null
    const observer = new IntersectionObserver(callback, { rootMargin: '160px' })
    return { observe: () => observer.observe(card.value), disconnect: () => observer.disconnect() }
  }
})

onMounted(start)
onBeforeUnmount(stop)
</script>

<template>
  <article ref="card" class="campus-card">
    <header>
      <div class="campus-card-location">
        <small v-if="publicComplaintCategories[content.category]">{{ publicComplaintCategories[content.category] }}</small>
        <strong>{{ content.roomName || '未关联空间' }}</strong>
      </div>
      <span class="pill pill-neutral">{{ complaintStatuses[content.status] }}</span>
    </header>
    <p>{{ content.summary }}</p>
    <details v-if="content.details" :open="media.preview">
      <summary>详细说明</summary>
      <p>{{ content.details }}</p>
    </details>
    <div v-if="photosVisible && content.photoIds.length" class="campus-photo-grid" aria-label="公开照片">
      <ProtectedAttachment v-for="(id, index) in content.photoIds" :key="id"
        :source="{ attachment: { id }, loadContent: media.loadThumbnail || media.loadPhoto, loadPreview: media.loadThumbnail ? media.loadPhoto : undefined }"
        :display="{ photoNumber: index + 1, staticPreview: media.preview }" />
    </div>
  </article>
</template>

<style scoped>
.campus-card {
  display: grid;
  gap: 10px;
  padding: 14px 16px;
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--surface-2);
}
.campus-card header { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
.campus-card-location { display: grid; gap: 2px; }
.campus-card-location small { color: var(--text-3); font-size: var(--fs-caption); }
.campus-card p { margin: 0; color: var(--text-1); line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
.campus-card details { padding-top: 9px; border-top: 1px solid var(--hairline); }
.campus-card summary { width: fit-content; color: var(--primary-active); cursor: pointer; font-size: var(--fs-caption); font-weight: 600; }
.campus-card details p { margin-top: 8px; }
.campus-photo-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 135px), 1fr)); gap: 8px; width: min(100%, 480px); }
</style>
