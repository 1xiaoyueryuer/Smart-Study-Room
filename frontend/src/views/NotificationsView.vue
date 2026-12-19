<script setup>
import { formatCampusDateTime } from '../composables/campusDateTime.js'
import PageHelp from '../components/PageHelp.vue'
import {onMounted,onBeforeUnmount,watch} from 'vue'
import {listNotifications,markRead,markAllRead} from '../api/notification'
import {useNotificationStore} from '../stores/notification'
import {useAuthStore} from '../stores/auth'
import {createRecordPager} from '../composables/recordPage.js'
import {reviewNotificationTarget} from '../composables/reviewManagement.js'
import {validNotificationPage,validReadReceipt,reservationTarget,appealTarget,restrictionTarget,violationTarget,complaintTarget,adminWorkTarget,hasNotificationTarget,restrictionNoticeOf,notificationContent} from '../composables/notificationPage.js'
import SButton from '../components/ui/SButton.vue'
import SBanner from '../components/ui/SBanner.vue'
import NotificationDetailPanel from '../components/NotificationDetailPanel.vue'
import NotificationListPanel from '../components/NotificationListPanel.vue'
import { useNotificationsCenter } from '../composables/useNotificationsCenter.js'

const auth=useAuthStore(),notifStore=useNotificationStore()
const {
  scope,pager,list,loading,error,snapshot,snapshotQuery,buckets,category,selected,
  markingId,markingAll,actionError,writeNotice,typeMeta,categories,categoryQuery,
  currentCategoryLoaded,visibleItems,unreadCount,busy,
  selectCategory,turnPage,refreshMessages,onMarkRead,onMarkAll,selectItem,closeDetail,
  syncSelection,resetAccount,dispose
}=useNotificationsCenter({
  auth,notifStore,listNotifications,markRead,markAllRead,createRecordPager,validNotificationPage,validReadReceipt
})
watch(list,value=>syncSelection(value),{immediate:true})
watch(scope,()=>resetAccount())
onMounted(pager.refresh)
onBeforeUnmount(()=>{dispose()})
</script>

<template>
  <div class="page-view notifications-page">
    <header class="view-heading has-page-help with-action" data-page-title>
      <div class="heading-copy"><h1>消息中心</h1></div>
      <div class="head-actions">
        <SButton :disabled="busy||!unreadCount" :loading="markingAll" @click="onMarkAll">全部标记已读</SButton>
      </div>
      <PageHelp title="消息说明"><ul class="tips"><li>需要取消预约或提交申诉时，请打开消息里的对应入口。</li><li>较早的消息如果没有相关事项入口，可以前往相应页面查看记录。</li></ul></PageHelp>
    </header>

    <SBanner v-if="actionError || notifStore.error" type="error" :title="actionError || '暂时无法更新未读消息数'">
      <SButton size="sm" :disabled="busy" :loading="loading" @click="refreshMessages()">检查已读状态</SButton>
    </SBanner>
    <p v-if="writeNotice" class="write-notice" role="status">{{ writeNotice }}</p>

    <div class="notif-workbench">
      <NotificationListPanel
        :categories="categories"
        :category="category"
        :unread-count="unreadCount"
        :busy="busy"
        :loading="loading"
        :visible-items="visibleItems"
        :selected="selected"
        :error="error"
        :type-meta="typeMeta"
        :snapshot="snapshot"
        :snapshot-query="snapshotQuery"
        :current-category-loaded="currentCategoryLoaded"
        @select-category="selectCategory"
        @select-item="selectItem"
        @reload="refreshMessages()"
        @page="turnPage"
      />

      <NotificationDetailPanel :selected="selected" :type-meta="typeMeta" @close="closeDetail" />
    </div>
  </div>
</template>

<style scoped>
.notifications-page { max-width: 1480px; }
.view-heading.with-action { display: flex; align-items: flex-end; justify-content: space-between; gap: 18px; flex-wrap: wrap; }
.head-actions { display: flex; gap: 10px; }
.write-notice { color: var(--text-3); font-size: var(--fs-caption); margin: -8px 0 14px; }
.notif-workbench { display: grid; grid-template-columns: minmax(320px, 400px) minmax(0, 1fr); gap: 20px; align-items: stretch; }
@media (max-width: 960px) {
  .notif-workbench { grid-template-columns: 1fr; }
}
</style>
