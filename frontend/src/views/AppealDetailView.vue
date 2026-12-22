<script setup>
import {onBeforeUnmount,watch} from 'vue'
import {getAppeal} from '../api/appeal'
import {validAppealDetail} from '../composables/appealForm.js'
import {useAppealDetail} from '../composables/useAppealDetail.js'
import AppealRecord from '../components/AppealRecord.vue'
import SButton from '../components/ui/SButton.vue'
import SBanner from '../components/ui/SBanner.vue'
const props=defineProps({id:{type:[String,Number],required:true}})
const {record,loading,error,load,dispose}=useAppealDetail({getId:()=>props.id,getAppeal,validAppealDetail})
watch(()=>props.id,load,{immediate:true});onBeforeUnmount(dispose)
</script>
<template>
  <div class="page-view appeal-detail">
    <header class="view-heading" data-page-title>
      <h1>申诉详情</h1>
      <RouterLink to="/profile#appeals">返回我的申诉</RouterLink>
    </header>
    <section class="card">
      <p v-if="loading" role="status">正在加载申诉…</p>
      <SBanner v-else-if="error" type="error" :title="error">
        <SButton @click="load">重新加载</SButton>
      </SBanner>
      <template v-else-if="record">
        <SButton @click="load">更新进度</SButton>
        <AppealRecord :record="record" />
      </template>
    </section>
  </div>
</template>
<style scoped>.appeal-detail{max-width:1100px}.appeal-detail>.card{display:grid;gap:14px;min-width:0}</style>
