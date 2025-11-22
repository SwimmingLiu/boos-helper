<script lang="ts" setup>
import { useModel } from '@/composables/useModel'
import { useStatistics } from '@/composables/useStatistics'
import { useConf } from '@/stores/conf'
import { useSignedKey } from '@/stores/signedKey'
import { useUser } from '@/stores/user'
import { logger } from '@/utils/logger'
import { useMouse, useMouseInElement } from '@vueuse/core'
import { ElMessage } from 'element-plus'
import { computed, onMounted, onUnmounted, ref, provide } from 'vue'
import aboutVue from '../components/about.vue'
import configVue from '../components/config.vue'
import logsVue from '../components/logs.vue'
import serviceVue from '../components/service.vue'
import statisticsVue from '../components/statistics.vue'
import { useDeliver } from '../hooks/useDeliver'
import schoolRecruitCardVue from './school-recruit-card.vue'
import { useSchoolRecruitData } from './useSchoolRecruitData'

const user = useUser()
const model = useModel()
const signedKey = useSignedKey()
const deliver = useDeliver()
const { todayData } = useStatistics()
const conf = useConf()
const { x, y } = useMouse({ type: 'client' })

// 秋招数据相关
const { schoolRecruitJobs, loadSchoolRecruitJobs, isLoading, fetchUserInfo, autoLoadNextPageIfNeeded, jobStatusMap } = useSchoolRecruitData()

// 提供状态管理给子组件
provide('jobStatusMap', jobStatusMap)

// 移动端展开/收缩状态
const isExpanded = ref(false)
const helpVisible = ref(false)
const searchRef = ref()
const tabsRef = ref()
const helpContent = ref('鼠标移到对应元素查看提示')
const { isOutside } = useMouseInElement(tabsRef)

const triggerRef = computed(() => {
  return {
    getBoundingClientRect() {
      return DOMRect.fromRect({
        width: 0,
        height: 0,
        x: x.value,
        y: y.value,
      })
    },
  }
})

const boxStyles = computed(() => {
  if (helpVisible.value && !isOutside.value) {
    const element = document.elementFromPoint(x.value, y.value)
    const el = findHelp(element as HTMLElement)
    if (el) {
      const bounding = el.getBoundingClientRect()
      return {
        width: `${bounding.width}px`,
        height: `${bounding.height}px`,
        left: `${bounding.left}px`,
        top: `${bounding.top}px`,
        display: 'block',
        backgroundColor: '#3eaf7c33',
        transition: 'all 0.08s linear',
      } as Record<string, string | number>
    }
  }
  return {
    display: 'none',
  }
})

function findHelp(dom: HTMLElement | null) {
  if (!dom)
    return
  const help = dom.dataset.help
  if (help) {
    helpContent.value = help
    return dom
  }
  return findHelp(dom.parentElement)
}

/**
 * 切换展开/收缩状态
 */
function toggleExpanded() {
  isExpanded.value = !isExpanded.value
}

onMounted(async () => {
  void conf.confInit()
  void user.initUser()
  void user.initCookie()
  void model.initModel()
  void signedKey.initSignedKey()

  // 获取秋招页面用户信息并设置到全局变量
  try {
    const userInfo = await fetchUserInfo()
    window.__schoolRecruitUserInfo = userInfo
    logger.info('秋招页面用户信息设置成功', userInfo)
  } catch (e) {
    logger.warn('获取秋招页面用户信息失败', { error: e })
  }

  // 设置秋招自动分页函数到全局变量
  window.__schoolRecruitAutoLoad = autoLoadNextPageIfNeeded
  logger.info('秋招自动分页函数已设置到全局变量')

  // 加载秋招数据
  try {
    await loadSchoolRecruitJobs()
  }
  catch (e) {
    logger.error('加载秋招数据失败', { error: e })
    ElMessage.error(`秋招数据加载失败: ${e instanceof Error ? e.message : '未知错误'}`)
  }

  const t = setInterval(() => {
    void signedKey.refreshSignedKeyInfo()
  }, 1000 * 60 * 20)
  onUnmounted(() => {
    clearInterval(t)
  })
})

function tagOpen(url: string) {
  window.open(url)
}

const VITE_VERSION = __APP_VERSION__

const isDot = computed(() => {
  return (signedKey.netConf?.version ?? '0') > VITE_VERSION
})

function openStore() {
  window.__q_openStore?.()
}
</script>

<template>
  <el-config-provider namespace="ehp">
    <div class="school-recruit-container">
      <!-- 移动端折叠切换按钮 -->
      <div class="school-recruit-toggle" @click="toggleExpanded">
        <span>{{ isExpanded ? '收起' : '展开' }} Boss助手 {{ isExpanded ? '▲' : '▼' }}</span>
        <span style="margin-left: 8px; font-size: 11px; color: #666;">
          秋招模式 ({{ schoolRecruitJobs.length }}职位)
        </span>
      </div>

      <!-- 可折叠内容区域 -->
      <div
        class="school-recruit-content"
        :class="{ collapsed: !isExpanded, expanded: isExpanded }"
      >
        <h2 style="display: flex; align-items: center; font-size: 16px;">
          Boos-Helper 秋招版
          <el-badge
            :is-dot="isDot"
            :offset="[-2, 7]"
            style="cursor: pointer; display: inline-flex; margin: 0 4px"
            @click="openStore"
          >
            <el-tag type="primary" size="small">
              v{{ VITE_VERSION }} {{ isDot ? ' 有更新' : '' }}
            </el-tag>
          </el-badge>
          <el-text v-if="todayData.total > 0" style="margin-right: 15px; font-size: 12px;">
            今日: {{ todayData.success }}/{{ conf.formData.deliveryLimit.value }}
          </el-text>
          <el-text v-if="deliver.total > 0" style="font-size: 12px;">
            当前页面: {{ deliver.current + 1 }}/{{ deliver.total }}
          </el-text>
        </h2>

        <div
          style="
          z-index: 999;
          position: fixed;
          pointer-events: none;
          border-width: 1px;
        "
          :style="boxStyles"
        />

        <div v-if="signedKey.netConf && signedKey.netConf.notification" class="netAlerts">
          <template
            v-for="item in signedKey.netConf.notification.filter(
              (item) => item.type === 'alert',
            )"
            :key="item.key ?? item.data.title"
          >
          <!-- 通知组件保持不变 -->
          </template>
        </div>

        <ElTooltip :visible="helpVisible && !isOutside" :virtual-ref="triggerRef">
          <template #content>
            <div :style="`width: auto;max-width:${boxStyles.width};font-size:17px;`">
              {{ helpContent }}
            </div>
          </template>
        </ElTooltip>

        <ElTabs ref="tabsRef" data-help="鼠标移到对应元素查看提示" size="small">
          <ElTabPane label="统计" data-help="秋招投递统计">
            <statisticsVue />
          </ElTabPane>
          <ElTabPane
            ref="searchRef"
            label="筛选"
            data-help="秋招职位筛选"
          />
          <ElTabPane label="配置" data-help="投递配置设置">
            <configVue />
          </ElTabPane>
          <ElTabPane v-if="signedKey.signedKey" label="AI" data-help="AI功能">
            <serviceVue />
          </ElTabPane>
          <ElTabPane label="日志" data-help="投递日志">
            <logsVue />
          </ElTabPane>
          <ElTabPane
            label="关于"
            class="hp-about-box"
            data-help="关于秋招助手"
          >
            <aboutVue />
          </ElTabPane>
          <ElTabPane v-if="signedKey.netConf && signedKey.netConf.feedback">
            <template #label>
              <el-link
                size="small"
                style="height: 100%"
                @click.stop="tagOpen(signedKey.netConf.feedback)"
              >
                反馈
              </el-link>
            </template>
          </ElTabPane>
          <ElTabPane>
            <template #label>
              <ElCheckbox
                v-model="helpVisible"
                label="帮助"
                size="small"
                @click.stop=""
              />
            </template>
          </ElTabPane>
        </ElTabs>

        <!-- 秋招职位卡片展示 -->
        <Teleport to="#boss-helper-job-warp,.page-job-inner .page-job-content">
          <schoolRecruitCardVue
            :jobs="schoolRecruitJobs"
            :loading="isLoading"
          />
        </Teleport>
      </div>
    </div>
  </el-config-provider>
</template>

<style lang="scss">
@import './index.scss';

/* 针对移动端的特殊优化 */
@media (max-width: 768px) {
  .school-recruit-container {
    .ehp-tabs__content {
      padding: 8px 0 !important;
    }

    .ehp-tab-pane {
      font-size: 12px !important;
    }

    .ehp-button {
      font-size: 12px !important;
      padding: 6px 12px !important;
    }

    .ehp-statistic {
      .ehp-statistic__head {
        font-size: 12px !important;
      }

      .ehp-statistic__content {
        font-size: 18px !important;
      }
    }
  }
}
</style>
