<script setup>
import { formatCampusDateTime } from '../composables/campusDateTime.js'
import PageHelp from '../components/PageHelp.vue'
import {ref,computed,onMounted,onBeforeUnmount,watch} from 'vue'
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

const auth=useAuthStore(),notifStore=useNotificationStore(),markingId=ref(null),markingAll=ref(false),actionError=ref(''),writeNotice=ref('')
const scope=()=>`${auth.user?.id}:${auth.token}:${auth.user?.role}`
let alive=true
const pager=createRecordPager(async query=>{
 const identity=scope(),ticket=notifStore.beginUpdate(),response=await listNotifications(query)
 if(!alive||identity!==scope())throw new Error('账号已切换')
 if(!validNotificationPage(response.data,query))throw new Error('暂时无法加载消息')
 notifStore.acceptUnread(response.data.counts.unread,ticket)
 return response
},{blocked:()=>markingId.value!==null||markingAll.value})
const {items:list,loading,error,snapshot,snapshotQuery}=pager
const buckets=computed(()=>({all:snapshot.value?.counts?.total??0,unread:snapshot.value?.counts?.unread??0,...(snapshot.value?.counts?.by_type||{})}))
const category=ref('all'),selected=ref(null)


const typeMeta = {
  reservation_checkin:{text:'签到成功',color:'var(--green-strong)',bg:'var(--green-weak)'},
  reservation_completed:{text:'使用结束',color:'var(--text-2)',bg:'var(--surface-3)'},
  review_replied:{text:'评价回复',color:'var(--primary-active)',bg:'var(--primary-weak)'},
  review_hidden:{text:'评价隐藏',color:'var(--text-2)',bg:'var(--surface-3)'},
  reservation_corrected_checkin:{text:'核实补签',color:'var(--primary-active)',bg:'var(--primary-weak)'},
  reservation_success:{text:'预约成功',color:'var(--green-strong)',bg:'var(--green-weak)'},
  reservation_cancelled:{text:'预约取消',color:'var(--text-3)',bg:'var(--surface-3)'},
  management_cancelled:{text:'资源管理取消',color:'var(--amber-strong)',bg:'var(--amber-weak)'},
  checkin_reminder:{text:'签到提醒',color:'var(--primary-active)',bg:'var(--primary-weak)'},
  appeal_reviewed:{text:'申诉审核',color:'var(--primary-active)',bg:'var(--primary-weak)'},
  restriction_started:{text:'限制生效',color:'var(--red-strong)',bg:'var(--red-weak)'},
  restriction_released:{text:'限制解除',color:'var(--green-strong)',bg:'var(--green-weak)'},
  restriction_cancelled:{text:'限制取消预约',color:'var(--text-2)',bg:'var(--surface-3)'},
  violation:{text:'违规通知',color:'var(--red-strong)',bg:'var(--red-weak)'},
  credit_change:{text:'历史信用变动',color:'var(--amber-strong)',bg:'var(--amber-weak)'},
  waitlist_promoted:{text:'历史候补',color:'var(--violet-strong)',bg:'var(--violet-weak)'},
  complaint_feedback:{text:'投诉反馈',color:'var(--primary-active)',bg:'var(--primary-weak)'},
  complaint_auto_closed:{text:'投诉结案',color:'var(--text-2)',bg:'var(--surface-3)'},
  complaint_initial_arrangement:{text:'工单受理',color:'var(--primary-active)',bg:'var(--primary-weak)'},
  complaint_priority_assessed:{text:'报修优先级',color:'var(--primary-active)',bg:'var(--primary-weak)'},
  complaint_service_progress:{text:'维修进度',color:'var(--primary-active)',bg:'var(--primary-weak)'},
  admin_complaint_urgent:{text:'紧急报修',color:'var(--red-strong)',bg:'var(--red-weak)'},
  admin_complaint_returned:{text:'退回核查',color:'var(--amber-strong)',bg:'var(--amber-weak)'},
  admin_appeal_submitted:{text:'待审申诉',color:'var(--primary-active)',bg:'var(--primary-weak)'},
  system:{text:'系统通知',color:'var(--text-2)',bg:'var(--surface-3)'}
}

const groups = {
  all: null,
  unread: null,
  reservation: ['reservation_success','reservation_cancelled','reservation_checkin','reservation_completed','reservation_corrected_checkin','management_cancelled','restriction_cancelled','checkin_reminder'],
  system: ['system','violation','restriction_started','restriction_released','credit_change','waitlist_promoted','appeal_reviewed'],
  feedback: ['complaint_feedback','complaint_auto_closed','complaint_initial_arrangement','complaint_priority_assessed','complaint_service_progress','review_replied','review_hidden'],
  tasks: ['admin_complaint_urgent','admin_complaint_returned','admin_appeal_submitted']
}
const categories = computed(() => [
  {key:'all',label:'全部'},
  {key:'unread',label:'未读'},
  ...(auth.isAdmin ? [{key:'tasks',label:'待办提醒'}] : [
    {key:'reservation',label:'预约',title:'预约提醒'},
    {key:'system',label:'系统',title:'系统通知'},
    {key:'feedback',label:'反馈',title:'工单与评价'}
  ])
])
const categoryQuery = computed(() => {
  if (category.value === 'unread') return {is_read:'false'}
  const types = groups[category.value]
  return types ? {types:types.join(',')} : {}
})
const currentCategoryLoaded = computed(() =>
  snapshotQuery.value && snapshotQuery.value.is_read === categoryQuery.value.is_read &&
  snapshotQuery.value.types === categoryQuery.value.types
)
const visibleItems = computed(() => currentCategoryLoaded.value ? list.value : [])
const unreadCount = computed(() => buckets.value.unread)
const busy=computed(()=>markingId.value!==null||markingAll.value)

function selectCategory(key) {
  if (busy.value || category.value===key) return
  category.value=key
  selected.value=null
  pager.filters.value=categoryQuery.value
  return pager.apply()
}
function turnPage(page) {
  selected.value=null
  return pager.turn(page)
}

async function refreshMessages(force = false) {
  const identity = scope()
  const [loaded] = await Promise.all([
    currentCategoryLoaded.value ? pager.refresh(force) : pager.load(1,{apply:true,force}),
    notifStore.refresh()
  ])
  if (!alive || identity !== scope() || !loaded || !currentCategoryLoaded.value) return
  const { page, page_size, total } = snapshot.value
  const lastPage = Math.max(1, Math.ceil(total / page_size))
  if (page > lastPage) await pager.load(lastPage, { force })
  if (alive && identity === scope()) actionError.value = ''
}
async function onMarkRead(item){
  if(busy.value||item.is_read||!Number.isSafeInteger(item.id)||item.id<1)return
  const identity=scope(),ticket=notifStore.beginUpdate()
  markingId.value=item.id;actionError.value='';writeNotice.value=''
  try{
    const {data}=await markRead(item.id)
    if(!alive||identity!==scope())return
    if(!validReadReceipt(data,item.id))throw new Error('已读状态待确认')
    notifStore.acceptUnread(data.unread_count,ticket)
    if(selected.value?.id===item.id) selected.value={...selected.value,is_read:true}
    writeNotice.value='已标记为已读'
    await refreshMessages(true)
  }catch{if(alive&&identity===scope())actionError.value='暂时无法确认这条消息的已读状态'}
  finally{if(alive&&identity===scope())markingId.value=null}
}
async function onMarkAll(){
  if(busy.value)return
  const identity=scope(),ticket=notifStore.beginUpdate()
  markingAll.value=true;actionError.value='';writeNotice.value=''
  try{
    const {data}=await markAllRead()
    if(!alive||identity!==scope())return
    if(!validReadReceipt(data,null))throw new Error('已读状态待确认')
    notifStore.acceptUnread(data.unread_count,ticket)
    writeNotice.value=data.marked ? `已标记 ${data.marked} 条消息为已读` : data.unread_count ? '还有未读消息' : '当前消息均已读'
    await refreshMessages(true)
  }catch{if(alive&&identity===scope())actionError.value='暂时无法确认是否全部标记为已读'}
  finally{if(alive&&identity===scope())markingAll.value=false}
}
function selectItem(item){
  selected.value=item
  if(!item.is_read)void onMarkRead(item)
}
function closeDetail(){selected.value=null;actionError.value='';writeNotice.value=''}




watch(list,(value)=>{
  const updated=value.find(item=>item.id===selected.value?.id)
  if (updated) selected.value=updated
  else if (category.value!=='unread' || !selected.value?.is_read) selected.value=value[0]||null
},{immediate:true})
watch(scope,()=>{category.value='all';selected.value=null;pager.filters.value={};pager.applied.value={};pager.items.value=[];pager.snapshot.value=null;pager.snapshotQuery.value=null;pager.loaded.value=false;actionError.value='';writeNotice.value='';markingId.value=null;markingAll.value=false;void pager.load()})
onMounted(pager.refresh);onBeforeUnmount(()=>{alive=false;pager.dispose()})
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
