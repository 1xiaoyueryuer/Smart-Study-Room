<script setup>
import SButton from './ui/SButton.vue'
import SBanner from './ui/SBanner.vue'
import SEmpty from './ui/SEmpty.vue'
import ComplaintRecord from './ComplaintRecord.vue'

defineProps({
  selection: { type: Object, required: true },
  content: { type: Object, required: true }
})
defineEmits(['close', 'retry'])
</script>

<template>
  <section class="card detail-panel" :class="{'align-empty': !content.detail && selection.emptyList}">
    <div class="detail-head">
      <h3>详情</h3>
      <div class="row-actions">
        <RouterLink v-if="selection.selectedId" :to="`/complaints/${selection.selectedId}`" class="text-link">处理进度与可见范围</RouterLink>
        <SButton v-if="selection.selectedId" size="sm" @click="$emit('close')">关闭</SButton>
      </div>
    </div>
    <p v-if="content.loading" role="status">正在加载详情…</p>
    <SBanner v-if="content.error" type="error" title="暂时无法加载这条记录"><SButton size="sm" @click="$emit('retry')">重新加载详情</SButton></SBanner>
    <ComplaintRecord v-if="content.detail && !content.loading" :record="content.detail" :view="{ targetProgress: content.targetProgress, compact: true }" />
    <SEmpty v-else-if="!content.loading && !content.error" description="选择一条记录查看处理进度" />
  </section>
</template>

<style scoped>
.detail-panel { display: flex; flex-direction: column; min-width: 0; min-height: 420px; }
/* 未选中记录时，空态在详情卡片内上下居中 */
.detail-panel :deep(.empty-state) { flex: 1 1 auto; }
/* 左栏也没有记录时，右栏空态与左侧「该分类暂无记录」对齐：底部预留分页控件的位置（78px 按钮 + 12px 间距） */
.detail-panel.align-empty :deep(.empty-state) { flex: 0 0 auto; margin-top: auto; margin-bottom: 90px; }
.detail-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-bottom: 12px; margin-bottom: 14px; border-bottom: 1px solid var(--hairline); }
.text-link { color: var(--primary); font-size: var(--fs-caption); text-decoration: none; }
.text-link:hover { text-decoration: underline; }
@media (max-width: 960px) {
  .detail-panel.align-empty :deep(.empty-state) { flex: 1 1 auto; margin: 0; }
}
</style>
