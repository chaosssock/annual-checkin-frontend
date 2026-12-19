<template>
  <div class="screen-root">
    <!-- 顶部条 -->
    <header class="screen-head">
      <div class="head-left">
        <span class="brand-dot"></span>
        <span class="event-name">{{ s?.eventName || '年度晚会' }}</span>
      </div>
      <div class="head-right">
        <span class="clock">{{ clock }}</span>
        <span v-if="conn === 'offline'" class="conn conn-off">网络重连中 · 显示最后状态</span>
        <span v-else-if="conn === 'polling'" class="conn conn-warn">轮询模式</span>
        <span v-else-if="conn === 'reconnecting'" class="conn conn-warn">重连中</span>
        <span v-else class="conn conn-ok">● 实时</span>
      </div>
    </header>

    <!-- 加载态 -->
    <div v-if="!hasData" class="boot">
      <div class="boot-mark">年</div>
      <p>正在连接大屏数据…</p>
    </div>

    <template v-else>
      <!-- 主模式 -->
      <section v-if="displayMode === 'main'" class="mode-main">
        <div class="main-hero">
          <div class="hero-title">2026 年度晚会</div>
          <div class="hero-sub">同心同行 · 共赴新程</div>
        </div>
        <div class="stat-row">
          <div class="stat-card">
            <div class="stat-num">{{ s!.overview.expected }}</div>
            <div class="stat-label">应到人数</div>
          </div>
          <div class="stat-card accent">
            <div class="stat-num">{{ s!.overview.arrived }}</div>
            <div class="stat-label">已到人数</div>
          </div>
          <div class="stat-card">
            <div class="stat-num">{{ (s!.overview.rate * 100).toFixed(0) }}<small>%</small></div>
            <div class="stat-label">签到率</div>
          </div>
        </div>
        <div class="dept-grid">
          <div v-for="d in s!.departments" :key="d.deptId" class="dept-item">
            <div class="dept-name">{{ d.name }}</div>
            <div class="dept-bar"><i :style="{ width: Math.min(100, d.rate * 100) + '%' }"></i></div>
            <div class="dept-count">{{ d.arrived }}/{{ d.expected }}</div>
          </div>
        </div>
      </section>

      <!-- 头像墙模式 -->
      <section v-else-if="displayMode === 'wall'" class="mode-wall">
        <div class="mode-title">签到头像墙</div>
        <AvatarWall :slots="s!.wallSlots" :cell="64" :gap="8" />
      </section>

      <!-- 祝福语模式 -->
      <section v-else-if="displayMode === 'wish'" class="mode-wish">
        <div class="mode-title">新春祝福</div>
        <div v-if="s!.wishes.length" class="wish-grid">
          <div v-for="w in s!.wishes.slice(0, 12)" :key="w.id" class="wish-card">
            <div class="wish-quote">“</div>
            <p>{{ w.content }}</p>
            <div class="wish-from">— {{ w.name }} · {{ w.deptName }}</div>
          </div>
        </div>
        <div v-else class="empty-hint">还没有祝福语，扫码提交后上墙</div>
      </section>

      <!-- 开奖模式 -->
      <section v-else-if="displayMode === 'lottery'" class="mode-lottery">
        <div class="mode-title">{{ s!.lottery?.currentPrize?.name || '幸运抽奖' }}</div>
        <div v-if="s!.lottery?.winners?.length" class="winner-grid">
          <div v-for="(w, i) in s!.lottery!.winners" :key="w.employeeId" class="winner-card">
            <div class="winner-avatar">
              <img v-if="w.avatarUrl" :src="w.avatarUrl" :alt="w.name" />
              <span v-else>{{ w.name.slice(0, 1) }}</span>
            </div>
            <div class="winner-info">
              <div class="winner-name">{{ w.name }}</div>
              <div class="winner-dept muted">{{ w.deptName }}</div>
            </div>
            <div class="winner-no">#{{ i + 1 }}</div>
          </div>
        </div>
        <div v-else class="empty-hint">获奖名单将在开奖后展示</div>
      </section>

      <!-- 入场曲线模式 -->
      <section v-else-if="displayMode === 'curve'" class="mode-curve">
        <div class="mode-title">入场趋势</div>
        <CurveChart :timeline="s!.timeline" />
      </section>

      <!-- 模式指示点 -->
      <nav class="mode-dots">
        <button
          v-for="m in modes" :key="m.key"
          :class="['dot', { active: m.key === displayMode }]"
          @click="manualMode = m.key"
          :title="m.label"
        ></button>
      </nav>

      <!-- 最近签到滚动条 -->
      <div class="recent-bar">
        <span class="recent-label">最新签到</span>
        <div class="recent-track">
          <transition-group name="slide">
            <span v-for="c in s!.recentCheckins.slice(0, 6)" :key="c.employeeId + c.checkedAt" class="recent-item">
              <b>{{ c.name }}</b> <em>{{ c.deptName }}</em>
            </span>
          </transition-group>
        </div>
      </div>

      <!-- 动态码角标 -->
      <div v-if="s!.dynamicCode" class="dynamic-code">
        <div class="dc-label">签到动态码</div>
        <div class="dc-value">{{ s!.dynamicCode }}</div>
        <div class="dc-hint">扫码签到时输入</div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { useScreenStore } from '@/stores/screen'
import type { ScreenMode } from '@/types'
import AvatarWall from '@/components/AvatarWall.vue'
import CurveChart from '@/components/CurveChart.vue'

const screen = useScreenStore()
const s = computed(() => screen.state)
const conn = computed(() => screen.conn)
const hasData = computed(() => screen.hasData)

const modes: { key: ScreenMode; label: string }[] = [
  { key: 'main', label: '主视觉' },
  { key: 'wall', label: '头像墙' },
  { key: 'wish', label: '祝福语' },
  { key: 'lottery', label: '抽奖' },
  { key: 'curve', label: '入场曲线' },
]

// 服务端 mode 为准；manualMode 仅用于本地展示切换/轮播，不改动后台配置
const manualMode = ref<ScreenMode | null>(null)
const rotateIndex = ref(0)
let rotateTimer: number | null = null
const displayMode = computed<ScreenMode>(() => manualMode.value ?? (autoRotate.value ? modes[rotateIndex.value].key : screen.mode))

const autoRotate = computed(() => (s.value?.autoRotateSec ?? 0) > 0)

function setupRotate() {
  if (rotateTimer !== null) { window.clearInterval(rotateTimer); rotateTimer = null }
  if (autoRotate.value && !manualMode.value) {
    rotateIndex.value = Math.max(0, modes.findIndex((m) => m.key === screen.mode))
    rotateTimer = window.setInterval(() => {
      rotateIndex.value = (rotateIndex.value + 1) % modes.length
    }, (s.value?.autoRotateSec ?? 10) * 1000)
  }
}
watch(autoRotate, setupRotate)
watch(() => screen.mode, () => { manualMode.value = null; setupRotate() })

// 时钟
const clock = ref('')
let clockTimer: number | null = null
function tickClock() { clock.value = new Date().toLocaleTimeString('zh-CN', { hour12: false }) }

onMounted(() => {
  tickClock()
  clockTimer = window.setInterval(tickClock, 1000)
  screen.start()
})
onBeforeUnmount(() => {
  screen.stop()
  if (clockTimer !== null) window.clearInterval(clockTimer)
  if (rotateTimer !== null) window.clearInterval(rotateTimer)
})
</script>

<style scoped>
.screen-root {
  min-height: 100dvh; width: 100%; overflow: hidden; position: relative;
  background: radial-gradient(ellipse at 50% 0%, #8a2231 0%, #5c121d 45%, #2a0910 100%);
  color: #fff; padding: 0 3vw;
}
.screen-head {
  height: 9vh; min-height: 56px; display: flex; align-items: center; justify-content: space-between;
  border-bottom: 1px solid rgba(212,175,55,.25);
}
.head-left, .head-right { display: flex; align-items: center; gap: 16px; }
.brand-dot { width: 12px; height: 12px; border-radius: 50%; background: var(--gold); box-shadow: 0 0 18px var(--gold); }
.event-name { font-size: clamp(16px, 1.5vw, 26px); font-weight: 600; letter-spacing: 2px; }
.clock { font-size: clamp(14px, 1.2vw, 22px); font-variant-numeric: tabular-nums; color: rgba(255,255,255,.85); }
.conn { font-size: clamp(11px, .9vw, 15px); padding: 4px 12px; border-radius: 12px; }
.conn-ok { color: #b8f5cf; background: rgba(46,125,91,.25); }
.conn-warn { color: #ffe0a3; background: rgba(200,140,20,.22); }
.conn-off { color: #ffc4c4; background: rgba(192,57,43,.3); }

.boot { min-height: 80vh; display: grid; place-content: center; text-align: center; gap: 18px; }
.boot-mark { width: 90px; height: 90px; margin: 0 auto; border: 2px solid var(--gold); border-radius: 50%; display: grid; place-items: center; font-size: 44px; color: var(--gold); }
.boot p { color: rgba(255,255,255,.7); }

.mode-main, .mode-wall, .mode-wish, .mode-lottery, .mode-curve {
  height: 78vh; display: flex; flex-direction: column; align-items: center;
}
.main-hero { text-align: center; margin: 4vh 0 3vh; }
.hero-title { font-size: clamp(36px, 5vw, 88px); font-weight: 800; letter-spacing: 8px; text-shadow: 0 6px 30px rgba(0,0,0,.4); }
.hero-sub { font-size: clamp(16px, 1.8vw, 30px); color: var(--gold); letter-spacing: 12px; margin-top: 1.5vh; }
.stat-row { display: flex; gap: 3vw; }
.stat-card {
  width: clamp(150px, 16vw, 280px); padding: 2.5vh 1vw; text-align: center;
  background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.12); border-radius: 16px;
}
.stat-card.accent { background: rgba(212,175,55,.14); border-color: rgba(212,175,55,.4); }
.stat-num { font-size: clamp(34px, 4vw, 68px); font-weight: 700; font-variant-numeric: tabular-nums; }
.stat-num small { font-size: .5em; }
.stat-label { font-size: clamp(12px, 1vw, 18px); color: rgba(255,255,255,.7); margin-top: .8vh; }
.dept-grid { margin-top: 3vh; width: min(1100px, 92%); display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1.4vh 2vw; }
.dept-item { display: grid; grid-template-columns: 80px 1fr 60px; align-items: center; gap: 10px; font-size: clamp(11px, .95vw, 16px); }
.dept-bar { height: 7px; background: rgba(255,255,255,.12); border-radius: 4px; overflow: hidden; }
.dept-bar i { display: block; height: 100%; background: linear-gradient(90deg, var(--gold), #f6d97a); border-radius: 4px; transition: width .5s; }
.dept-count { text-align: right; color: rgba(255,255,255,.75); font-variant-numeric: tabular-nums; }

.mode-title { font-size: clamp(22px, 2.4vw, 42px); letter-spacing: 6px; margin: 3vh 0 2vh; color: var(--gold); }
.mode-wall { padding-bottom: 2vh; }
.mode-wall > :last-child { flex: 1; width: min(1600px, 96%); min-height: 0; }

.wish-grid { width: min(1400px, 94%); display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1.5vh 1.5vw; overflow: hidden; }
.wish-card {
  background: rgba(255,255,255,.06); border: 1px solid rgba(212,175,55,.2);
  border-radius: 12px; padding: 1.6vh 1.4vw; position: relative;
}
.wish-quote { font-size: 40px; color: rgba(212,175,55,.4); line-height: .7; }
.wish-card p { font-size: clamp(13px, 1.1vw, 19px); margin: 1vh 0; line-height: 1.5; }
.wish-from { text-align: right; font-size: clamp(11px, .9vw, 15px); color: var(--gold); }
.empty-hint { color: rgba(255,255,255,.5); font-size: clamp(14px, 1.2vw, 20px); margin-top: 10vh; }

.winner-grid { width: min(1500px, 96%); display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 2vh 2vw; overflow: hidden; }
.winner-card { display: flex; align-items: center; gap: 14px; background: rgba(255,255,255,.06); border: 1px solid rgba(212,175,55,.25); border-radius: 14px; padding: 1.6vh 1.2vw; }
.winner-avatar { width: clamp(44px, 4vw, 68px); height: clamp(44px, 4vw, 68px); border-radius: 50%; overflow: hidden; background: var(--brand); display: grid; place-items: center; font-size: 24px; flex: none; }
.winner-avatar img { width: 100%; height: 100%; object-fit: cover; }
.winner-info { flex: 1; }
.winner-name { font-size: clamp(15px, 1.3vw, 22px); font-weight: 600; }
.winner-dept { font-size: clamp(11px, .9vw, 14px); }
.muted { color: rgba(255,255,255,.6); }
.winner-no { color: var(--gold); font-size: clamp(13px, 1.1vw, 18px); font-weight: 700; }
.mode-curve > :last-child { flex: 1; width: min(1500px, 96%); min-height: 0; }

.mode-dots { display: flex; gap: 10px; justify-content: center; margin: 1vh 0; }
.dot { width: 8px; height: 8px; border-radius: 50%; border: none; background: rgba(255,255,255,.3); cursor: pointer; padding: 0; transition: all .2s; }
.dot.active { background: var(--gold); width: 22px; border-radius: 4px; }

.recent-bar { height: 5vh; min-height: 34px; display: flex; align-items: center; gap: 16px; padding: 0 2vw; border-top: 1px solid rgba(255,255,255,.1); font-size: clamp(11px, .95vw, 16px); overflow: hidden; }
.recent-label { color: var(--gold); white-space: nowrap; }
.recent-track { display: flex; gap: 2vw; overflow: hidden; flex: 1; }
.recent-item { white-space: nowrap; color: rgba(255,255,255,.85); }
.recent-item em { font-style: normal; color: rgba(255,255,255,.5); }
.slide-enter-active, .slide-leave-active { transition: all .4s; }
.slide-enter-from { opacity: 0; transform: translateX(20px); }
.slide-leave-to { opacity: 0; transform: translateX(-20px); }

.dynamic-code {
  position: absolute; right: 3vw; bottom: 9vh; text-align: center;
  background: rgba(20,8,10,.82); border: 1px solid rgba(212,175,55,.5);
  border-radius: 14px; padding: 1.4vh 1.6vw;
}
.dc-label { font-size: clamp(10px, .85vw, 14px); color: rgba(255,255,255,.7); }
.dc-value { font-size: clamp(30px, 3.2vw, 56px); font-weight: 800; letter-spacing: 6px; color: var(--gold); font-variant-numeric: tabular-nums; line-height: 1.2; }
.dc-hint { font-size: clamp(9px, .75vw, 12px); color: rgba(255,255,255,.5); }
</style>
