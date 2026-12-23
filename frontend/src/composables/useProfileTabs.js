import { computed, ref } from 'vue'

export function useProfileTabs({ auth, route }) {
  const campusNumberLabels = { student: '学号', staff: '工号', admin: '工号' }
  const campusNumberLabel = computed(() => campusNumberLabels[auth.user?.role] || '校园编号')
  const campusNumber = computed(() => auth.user?.campus_id || (auth.user?.role === 'student' ? auth.user.student_no : null) || '未登记')

  const profileTabs = [
    { key: 'restrictions', label: '预约状态', title: '预约状态与限制' },
    { key: 'violations', label: '违规记录', title: '违规记录' },
    { key: 'appeals', label: '申诉进度', title: '本人申诉进度' },
    { key: 'reminders', label: '提醒', title: '本人提醒（不计违规）' },
    { key: 'credit', label: '信誉流水', title: '本人信誉分变动记录' }
  ]
  const profileTab = ref('restrictions')
  const mountedProfileTabs = ref(new Set(['restrictions']))
  function selectProfileTab(key) {
    profileTab.value = key
    if (!mountedProfileTabs.value.has(key)) {
      mountedProfileTabs.value = new Set([...mountedProfileTabs.value, key])
    }
  }
  function syncRouteHash() {
    const key = route.hash.slice(1)
    if (profileTabs.some(tab => tab.key === key)) selectProfileTab(key)
  }

  return {
    campusNumberLabel, campusNumber, profileTabs, profileTab, mountedProfileTabs,
    selectProfileTab, syncRouteHash
  }
}
