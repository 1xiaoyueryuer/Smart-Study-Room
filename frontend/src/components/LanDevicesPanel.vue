<script setup>
import AppIcon from './AppIcon.vue'
import SButton from './ui/SButton.vue'
import SBanner from './ui/SBanner.vue'
import STag from './ui/STag.vue'
import SEmpty from './ui/SEmpty.vue'
import SPagination from './ui/SPagination.vue'

defineProps({
  devices: { type: Array, default: () => [] },
  items: { type: Array, default: () => [] },
  page: { type: Number, default: 1 },
  pages: { type: Number, default: 1 },
  loading: Boolean,
  error: { type: String, default: '' },
  roleLabel: { type: Function, required: true },
  accessLabel: { type: Function, required: true },
  activeLabel: { type: Function, required: true }
})
defineEmits(['refresh', 'update:page'])
</script>

<template>
  <section class="card">
    <div class="card-title-row">
      <h3>在线设备 <span class="muted">共 {{ devices.length }} 台</span></h3>
      <SButton size="sm" variant="secondary" :loading="loading" @click="$emit('refresh')">
        <AppIcon name="refresh" :size="14" />刷新
      </SButton>
    </div>
    <p class="muted small">最近 90 秒内访问过系统的设备；令牌只以摘要形式保存在内存中，不展示账号标识。</p>
    <SBanner v-if="error" type="error" :title="error" />
    <div v-else class="table-wrap">
      <div class="table-scroll" tabindex="0" aria-label="在线设备表格，可左右滑动">
        <table class="table lan-device-table">
          <thead>
            <tr>
              <th style="width:120px">设备</th>
              <th style="width:100px">身份</th>
              <th style="width:110px">接入方式</th>
              <th style="width:120px">远端地址</th>
              <th style="min-width:110px">最近活跃</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="device in items" :key="device.id">
              <td>{{ device.device }}<STag v-if="device.is_self" type="info" style="margin-left:6px">本机</STag></td>
              <td>{{ roleLabel(device.role) }}</td>
              <td><STag :type="device.access === 'lan' ? 'success' : device.access === 'loopback' ? 'info' : 'warning'">{{ accessLabel(device.access) }}</STag></td>
              <td class="num">{{ device.remote_address || '—' }}</td>
              <td class="num">{{ activeLabel(device.active_seconds) }}</td>
            </tr>
          </tbody>
        </table>
        <SEmpty v-if="!devices.length" description="暂无其他在线设备。让同学连接同一 Wi-Fi 并打开接入地址，即可一起预约。" />
        <SPagination :model-value="page" :pages="pages" :total="devices.length" @update:model-value="$emit('update:page', $event)" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.lan-device-table { min-width: 620px; }
.small { font-size: 12.5px; }
</style>
