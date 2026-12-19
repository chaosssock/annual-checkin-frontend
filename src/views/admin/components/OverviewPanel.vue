<template>
  <div class="overview-panel" v-loading="loading">
    <div class="stat-cards">
      <div class="stat-card card">
        <div class="stat-label">应到人数</div>
        <div class="stat-value">{{ overview?.expected ?? '—' }}</div>
      </div>
      <div class="stat-card card">
        <div class="stat-label">已到人数</div>
        <div class="stat-value ok">{{ overview?.arrived ?? '—' }}</div>
      </div>
      <div class="stat-card card">
        <div class="stat-label">签到率</div>
        <div class="stat-value gold">{{ rateText }}</div>
      </div>
      <div class="stat-card card">
        <div class="stat-label">外部嘉宾</div>
        <div class="stat-value">{{ overview?.guestArrived ?? '—' }}</div>
      </div>
    </div>

    <div class="overview-grid">
      <section class="card block">
        <h3>签到方式分布</h3>
        <div class="method-row" v-for="m in methods" :key="m.key">
          <span class="method-name">{{ m.label }}</span>
          <el-progress :percentage="methodPercent(m.value)" :stroke-width="14" :color="m.color" />
          <span class="method-num">{{ m.value }}</span>
        </div>
      </section>
      <section class="card block">
        <h3>待处理</h3>
        <div class="pending-row">
          <el-badge :value="overview?.pendingAvatars ?? 0" :hidden="!overview?.pendingAvatars" type="warning">
            <span>待审头像</span>
          </el-badge>
          <el-badge :value="overview?.pendingWishes ?? 0" :hidden="!overview?.pendingWishes" type="warning">
            <span>待审祝福语</span>
          </el-badge>
        </div>
      </section>
    </div>

    <section class="card block">
      <div class="block-head">
        <h3>部门实到率</h3>
        <el-tag size="small" type="info">共 {{ departments.length }} 个部门</el-tag>
      </div>
      <el-table :data="departments" stripe size="small">
        <el-table-column prop="name" label="部门" min-width="140" />
        <el-table-column prop="expected" label="应到" width="90" />
        <el-table-column prop="arrived" label="实到" width="90" />
        <el-table-column label="签到率" min-width="220">
          <template #default="{ row }: { row: DeptStat }">
            <el-progress :percentage="Math.round(row.rate * 100)" :stroke-width="12" />
          </template>
        </el-table-column>
      </el-table>
    </section>

    <section class="card block">
      <div class="block-head">
        <h3>入场时间分布</h3>
        <el-radio-group v-model="bucket" size="small" @change="loadTimeline">
          <el-radio-button :value="1">1分钟</el-radio-button>
          <el-radio-button :value="5">5分钟</el-radio-button>
          <el-radio-button :value="10">10分钟</el-radio-button>
          <el-radio-button :value="30">30分钟</el-radio-button>
        </el-radio-group>
      </div>
      <div ref="chartEl" class="chart"></div>
      <el-empty v-if="!timeline.length && !loading" description="暂无签到数据" :image-size="70" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { adminApi } from '@/api'
import { ElMessage } from 'element-plus'
import type { AdminOverview, DeptStat, TimelinePoint } from '@/types'

echarts.use([LineChart, GridComponent, TooltipComponent, CanvasRenderer])

const loading = ref(false)
const overview = ref<AdminOverview | null>(null)
const departments = ref<DeptStat[]>([])
const timeline = ref<TimelinePoint[]>([])
const bucket = ref(5)
const chartEl = ref<HTMLElement | null>(null)
let chart: echarts.ECharts | null = null
let observer: ResizeObserver | null = null

const rateText = computed(() => overview.value ? `${Math.round(overview.value.rate * 100)}%` : '—')
const methods = computed(() => [
  { key: 'geo', label: '定位签到', value: overview.value?.byVerifyMethod.geo ?? 0, color: '#2e7d5b' },
  { key: 'code', label: '动态码签到', value: overview.value?.byVerifyMethod.code ?? 0, color: '#d4af37' },
  { key: 'manual', label: '手动补签', value: overview.value?.byVerifyMethod.manual ?? 0, color: '#7c1d2b' },
])
function methodPercent(v: number) {
  const total = overview.value?.arrived || 0
  return total ? Math.round(v / total * 100) : 0
}

async function load() {
  loading.value = true
  try {
    const [o, d] = await Promise.all([adminApi.overview(), adminApi.departments()])
    overview.value = o
    departments.value = d
    await loadTimeline()
  } catch (e) {
    ElMessage.error('加载统计失败')
  } finally {
    loading.value = false
  }
}

async function loadTimeline() {
  try {
    timeline.value = await adminApi.timeline(bucket.value)
    await nextTick()
    renderChart()
  } catch { ElMessage.error('加载时间分布失败') }
}

function renderChart() {
  if (!chartEl.value) return
  if (!chart) chart = echarts.init(chartEl.value)
  chart.setOption({
    tooltip: { trigger: 'axis' },
    grid: { left: 40, right: 20, top: 20, bottom: 30 },
    xAxis: {
      type: 'category',
      data: timeline.value.map(p => p.bucket.slice(11, 16)),
      axisLabel: { color: '#8a7f7a', fontSize: 11 },
    },
    yAxis: { type: 'value', minInterval: 1, axisLabel: { color: '#8a7f7a', fontSize: 11 } },
    series: [{
      type: 'line', smooth: true, symbolSize: 6,
      data: timeline.value.map(p => p.count),
      areaStyle: { color: 'rgba(212,175,55,.25)' },
      lineStyle: { color: '#7c1d2b', width: 2 },
      itemStyle: { color: '#7c1d2b' },
    }],
  }, true)
}

onMounted(() => {
  load()
  observer = new ResizeObserver(() => chart?.resize())
  if (chartEl.value) observer.observe(chartEl.value)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  chart?.dispose()
  chart = null
})

defineExpose({ reload: load })
</script>

<style scoped>
.overview-panel { display: grid; gap: 18px; }
.stat-cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
.stat-card { padding: 20px; text-align: center; }
.stat-label { font-size: 13px; color: var(--muted); }
.stat-value { font-size: 32px; font-weight: 700; margin-top: 8px; color: var(--ink); }
.stat-value.ok { color: var(--ok); }
.stat-value.gold { color: #b8912b; }
.overview-grid { display: grid; grid-template-columns: 1.4fr 1fr; gap: 18px; }
.block { padding: 18px 22px; }
.block h3 { margin: 0 0 14px; font-size: 15px; }
.block-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
.block-head h3 { margin: 0; }
.method-row { display: grid; grid-template-columns: 90px 1fr 40px; align-items: center; gap: 12px; margin-bottom: 12px; }
.method-name { font-size: 13px; color: var(--muted); }
.method-num { font-size: 13px; font-weight: 600; text-align: right; }
.pending-row { display: flex; gap: 32px; font-size: 14px; }
.chart { height: 240px; width: 100%; }
@media (max-width: 960px) {
  .stat-cards { grid-template-columns: repeat(2, 1fr); }
  .overview-grid { grid-template-columns: 1fr; }
}
</style>
