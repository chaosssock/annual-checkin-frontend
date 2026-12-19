<template>
  <div ref="el" class="curve-chart"></div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { ScreenState } from '@/types'

echarts.use([LineChart, GridComponent, TooltipComponent, CanvasRenderer])

const props = defineProps<{ timeline: ScreenState['timeline'] }>()
const el = ref<HTMLDivElement>()
let chart: echarts.ECharts | null = null
let ro: ResizeObserver | null = null

function render() {
  if (!chart) return
  const points = props.timeline || []
  chart.setOption({
    backgroundColor: 'transparent',
    grid: { left: 50, right: 30, top: 40, bottom: 40 },
    tooltip: { trigger: 'axis', backgroundColor: 'rgba(20,10,12,.9)', borderColor: '#d4af37', textStyle: { color: '#fff' } },
    xAxis: {
      type: 'category',
      data: points.map((p) => fmt(p.bucket)),
      axisLabel: { color: 'rgba(255,255,255,.6)', fontSize: 12 },
      axisLine: { lineStyle: { color: 'rgba(255,255,255,.25)' } },
    },
    yAxis: {
      type: 'value', minInterval: 1,
      axisLabel: { color: 'rgba(255,255,255,.6)' },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,.08)' } },
    },
    series: [{
      type: 'line', smooth: true, symbolSize: 8,
      data: points.map((p) => p.count),
      lineStyle: { color: '#d4af37', width: 3 },
      itemStyle: { color: '#fff3c4' },
      areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
        { offset: 0, color: 'rgba(212,175,55,.5)' },
        { offset: 1, color: 'rgba(212,175,55,.02)' },
      ]) },
    }],
  }, true)
}

function fmt(iso: string) {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
}

watch(() => props.timeline, render, { deep: true })
onMounted(() => {
  if (!el.value) return
  chart = echarts.init(el.value)
  ro = new ResizeObserver(() => chart?.resize())
  ro.observe(el.value)
  render()
})
onBeforeUnmount(() => { ro?.disconnect(); chart?.dispose(); chart = null })
</script>

<style scoped>
.curve-chart { width: 100%; height: 100%; }
</style>
