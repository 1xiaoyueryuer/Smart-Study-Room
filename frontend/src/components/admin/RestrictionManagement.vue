<script setup>
import { formatCampusDateTime } from '../../composables/campusDateTime.js'
import {onBeforeUnmount,onMounted} from 'vue'
import {listUsers} from '../../api/admin'
import {listAdminRestrictions,getAdminRestriction,createRestriction,releaseRestriction} from '../../api/restriction'
import {restrictionPayload,validEligibility,offsetInstant} from '../../composables/restrictionForm.js'
import {confirmDialog} from '../ui/feedback'
import RestrictionRecord from '../RestrictionRecord.vue'
import SButton from '../ui/SButton.vue'
import SDialog from '../ui/SDialog.vue'
import SInput from '../ui/SInput.vue'
import SSelect from '../ui/SSelect.vue'
import SBanner from '../ui/SBanner.vue'
import SEmpty from '../ui/SEmpty.vue'
import RecordFilters from '../RecordFilters.vue'
import RecordPageControls from '../RecordPageControls.vue'
import { useRestrictionManagement } from '../../composables/useRestrictionManagement.js'
const {
  snapshot,snapshotQuery,fields,users,usersError,items,loaded,loading,error,filters,applied,
  form,releaseForm,selected,submitting,unknown,readPending,pending,actionError,receipt,
  selectedDetails,detailLoading,detailMode,createOpen,busy,userOptions,filterUserOptions,
  loadUsers,loadList,choose,act,retryUnknown,refresh,openCreate,closeCreate,closeDetail,dispose
}=useRestrictionManagement({
  listUsers,listAdminRestrictions,getAdminRestriction,createRestriction,releaseRestriction,
  restrictionPayload,validEligibility,offsetInstant,confirmDialog,crypto
})
onMounted(()=>{void loadUsers();void loadList()})
onBeforeUnmount(()=>{dispose()})
defineExpose({loadList:refresh})
</script>
<template>
  <section class="restriction-management">
    <section class="card">
      <div class="card-title-row">
        <h3>预约限制管理</h3>
        <div class="title-actions">
          <SButton size="sm" :disabled="busy||loading" @click="openCreate">新增限制</SButton>
          <SButton size="sm" :loading="loading" @click="refresh">刷新</SButton>
        </div>
      </div>
      <RecordFilters v-model="filters" :config="{ fields, splitDates: true, disabled: busy||loading }" @apply="loadList({useApplied:false})" />
      <p v-if="loading" role="status">正在读取真实限制列表…</p>
      <SBanner v-if="error" type="error" :title="error">
        <SButton :disabled="submitting||unknown" @click="refresh">{{readPending?'重试读取已保存结果':'重试查询'}}</SButton>
      </SBanner>
      <div class="record-box">
        <div v-if="loaded" class="records">
          <section v-for="record in items" :key="record.id">
            <RestrictionRecord :record="record" summary-only />
            <div class="record-actions">
              <SButton size="sm" :disabled="busy" @click="choose(record,{viewOnly:true})">查看详情</SButton>
              <SButton size="sm" :disabled="busy||record.status!=='active'" @click="choose(record)">选择解除</SButton>
            </div>
          </section>
        </div>
        <SEmpty v-if="loaded&&!loading&&!error&&!items.length" description="当前条件暂无限制记录" />
        <p v-else-if="!loaded&&!loading&&!error">尚未读取限制列表。</p>
      </div>
      <RecordPageControls :snapshot="snapshot" :query="snapshotQuery" :fields="fields" :disabled="busy||loading" @page="loadList({page:$event})" />
    </section>
    <SBanner v-if="usersError" type="error" :title="usersError">
      <SButton :disabled="busy" @click="loadUsers">重试账号选项</SButton>
    </SBanner>
    <SBanner v-if="actionError" type="error" :title="actionError" />
    <div v-if="unknown">
      <SButton :loading="submitting" @click="retryUnknown">重试确认本次操作</SButton>
      <details><summary>查看操作编号</summary>{{pending?.body.operation_id}}</details>
    </div>
    <section v-if="receipt" class="card write-receipt">
      <h4>{{receipt.restriction.status === 'released' ? '预约限制已解除' : '预约限制已保存'}}</h4>
      <p>{{receipt.eligibility.can_book ? '操作完成时，该账号可以预约。' : '操作完成时，该账号暂不能预约。'}}</p>
      <p v-if="receipt.effects.cancelled_pending.length">已取消 {{receipt.effects.cancelled_pending.length}} 条待签到预约。</p>
      <p v-if="receipt.effects.settled_unused_count">已结算 {{receipt.effects.settled_unused_count}} 条未使用的预约。</p>
      <p v-if="receipt.effects.continued_checked_in_count">{{receipt.effects.continued_checked_in_count}} 条使用中的预约可以继续。</p>
      <ul v-if="receipt.effects.cancelled_pending.length">
        <li v-for="row in receipt.effects.cancelled_pending" :key="row.reservation_id">预约 #{{row.reservation_id}} · {{ formatCampusDateTime(row.ended_at) }} · {{row.termination_note}}</li>
      </ul>
      <p v-if="receipt.eligibility.active_restrictions.length">操作完成时，此账号有 {{receipt.eligibility.active_restrictions.length}} 条生效中的限制。</p>
      <RestrictionRecord v-for="record in receipt.eligibility.active_restrictions" :key="record.id" :record="record" />
    </section>

    <SDialog :model-value="createOpen" title="新增预约限制" width="720px" :show-close="!busy" :close-on-click-modal="!busy" :close-on-escape="!busy" @update:model-value="value=>{if(!value)closeCreate()}">
      <form class="write-form" @submit.prevent="act('create')">
        <SBanner v-if="actionError" type="error" :title="actionError" />
        <div v-if="unknown"><SButton type="button" :loading="submitting" @click="retryUnknown">重试确认本次操作</SButton></div>
        <label>校园账号<SSelect v-model="form.user_id" :options="userOptions" :disabled="busy" searchable /></label>
        <label>截止时刻<SInput v-model="form.ends_at" type="datetime-local" step="0.000001" :disabled="busy" required /></label>
        <label>公开原因<SInput v-model="form.reason" type="textarea" maxlength="1000" :disabled="busy" required /></label>
        <label>核实依据（仅管理员可见）<SInput v-model="form.verification_note" type="textarea" maxlength="2000" :disabled="busy" required placeholder="填写核实依据" /></label>
        <label><span><input v-model="form.facts_confirmed" type="checkbox" :disabled="busy" /> 我已核实相关情况</span></label>
        <SButton type="submit" variant="primary" :disabled="busy||loading" :loading="submitting&&pending?.action==='create'">核对并新增限制</SButton>
      </form>
      <template #footer><SButton :disabled="busy" @click="closeCreate">关闭</SButton></template>
    </SDialog>
    <SDialog :model-value="!!selected" :title="selected?`限制#${selected.id}详情`:'限制详情'" width="760px" :show-close="!busy" :close-on-click-modal="!busy" :close-on-escape="!busy" @update:model-value="value=>{if(!value)closeDetail()}">
      <section v-if="selected && detailMode==='view'" class="restriction-detail">
        <p v-if="detailLoading">正在读取私有管理依据…</p>
        <RestrictionRecord :record="selected" />
        <template v-if="selectedDetails">
          <p v-if="selectedDetails.verification_note" class="private-note">私有核实依据：{{selectedDetails.verification_note}}</p>
          <p v-if="selectedDetails.release_verification_note" class="private-note">解除私有核实依据：{{selectedDetails.release_verification_note}}</p>
        </template>
      </section>
      <form v-if="selected && detailMode==='release'" class="write-form" @submit.prevent="act('release')">
        <p v-if="selected.unverified && !detailLoading">记录不在当前页，请重新选择。</p>
        <label>公开解除原因<SInput v-model="releaseForm.reason" type="textarea" maxlength="1000" :disabled="busy||selected.unverified||selected.status!=='active'" required /></label>
        <label>私有核实依据<SInput v-model="releaseForm.verification_note" type="textarea" maxlength="2000" :disabled="busy||selected.unverified||selected.status!=='active'" required /></label>
        <label><span><input v-model="releaseForm.facts_confirmed" type="checkbox" :disabled="busy||selected.unverified||selected.status!=='active'" /> 我已核实相关情况</span></label>
        <SButton type="submit" :disabled="busy||loading||selected.unverified||selected.status!=='active'" :loading="submitting&&pending?.action==='release'">核对并仅解除此条</SButton>
      </form>
      <template #footer>
        <SButton :disabled="busy" @click="choose(selected,{keepDraft:true,viewOnly:detailMode==='view'})">重新读取</SButton>
        <SButton :disabled="busy" @click="closeDetail">关闭</SButton>
      </template>
    </SDialog>
  </section>
</template>
<style scoped>.record-box{margin-top:20px}.record-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:16px}.title-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.record-box{border:1px solid var(--border);border-radius:var(--r-lg);padding:18px;display:grid;gap:16px;min-height:120px;min-width:0}.restriction-management,.write-form,.records{display:grid;gap:18px;min-width:0}.write-form label,.filter-fields label{display:grid;gap:8px}.filter-fields{display:flex;flex-wrap:wrap;gap:16px;align-items:end}.filter-fields label{flex:1;min-width:160px}.private-note{white-space:pre-wrap;overflow-wrap:anywhere;padding:10px;background:var(--surface-2)}.write-receipt{overflow-wrap:anywhere}</style>
