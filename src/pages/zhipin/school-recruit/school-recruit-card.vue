<script lang="ts" setup>
import type { SchoolRecruitJob } from './useSchoolRecruitData'
import { computed, ref, inject } from 'vue'

interface Props {
  jobs: SchoolRecruitJob[]
  loading?: boolean
}

const _props = withDefaults(defineProps<Props>(), {
  loading: false,
})

const jobs = computed(() => _props.jobs)
const loading = computed(() => _props.loading)

const autoScroll = ref(true)
const cards = ref<HTMLDivElement>()

// 从父组件注入状态管理
const jobStatusMap = inject<Ref<Map<string, { status: string; msg: string }>>>('jobStatusMap', ref(new Map()))

/**
 * 获取职位的处理状态
 * @param encryptJobId 职位ID
 */
function getJobStatus(encryptJobId: string) {
  return jobStatusMap.value.get(encryptJobId) || { status: 'wait', msg: '等待处理' }
}

/**
 * 获取状态对应的样式类
 * @param status 状态
 */
function getStatusClass(status: string) {
  const statusMap: Record<string, string> = {
    'wait': 'status-wait',
    'running': 'status-running',
    'success': 'status-success',
    'error': 'status-error',
    'warn': 'status-warn',
  }
  return statusMap[status] || 'status-wait'
}

/**
 * 获取状态对应的显示文字
 * @param status 状态
 * @param msg 消息
 */
function getStatusText(status: string, msg: string) {
  const statusTextMap: Record<string, string> = {
    'wait': '等待',
    'running': '投递中',
    'success': '已投递',
    'error': '失败',
    'warn': '警告',
  }
  return statusTextMap[status] || msg
}

/**
 * 处理横向滚动
 * @param e 滚轮事件
 */
function scroll(e: any) {
  e.preventDefault()
  if (!cards.value) {
    return
  }
  const left = -e.wheelDelta || e.deltaY / 2
  cards.value.scrollLeft = cards.value.scrollLeft + left
  autoScroll.value = false
}

/**
 * 职位标签颜色映射
 */
function getLabelType(label: string) {
  const typeMap: Record<string, string> = {
    '在校/应届': 'success',
    '本科': 'primary',
    '硕士': 'warning',
    '博士': 'danger',
    'Java': 'info',
    'Python': 'success',
    'Go': 'warning',
    'JavaScript': 'primary',
  }
  return typeMap[label] || ''
}

/**
 * 公司规模格式化
 */
function formatScale(scale: string) {
  if (!scale)
    return ''
  return scale.replace('人', '人').replace('-', '-')
}

/**
 * 薪资范围颜色
 */
function getSalaryColor(salary: string) {
  const match = salary.match(/(\d+)-(\d+)K/)
  if (match) {
    const avg = (Number.parseInt(match[1]) + Number.parseInt(match[2])) / 2
    if (avg >= 25)
      return '#f56c6c' // 高薪红色
    if (avg >= 15)
      return '#e6a23c' // 中等橙色
    return '#67c23a' // 低薪绿色
  }
  return '#909399' // 默认灰色
}

/**
 * 打开职位详情
 * @param job 职位信息
 */
function openJobDetail(job: SchoolRecruitJob) {
  const detailUrl = `https://www.zhipin.com/job_detail/${job.encryptJobId}.html`
  window.open(detailUrl, '_blank')
}

/**
 * 格式化公司阶段
 */
function formatStage(stage: string) {
  if (!stage)
    return ''
  return stage.replace('轮', '轮').replace('融资', '融资')
}

/**
 * 是否为移动端
 */
const isMobile = computed(() => {
  return window.innerWidth <= 768
})
</script>

<template>
  <div class="school-recruit-cards">
    <!-- 加载状态 -->
    <div v-if="loading" class="loading-container">
      <el-skeleton :rows="3" animated />
    </div>

    <!-- 职位卡片网格 -->
    <div v-else ref="cards" class="card-grid" @wheel.stop="scroll">
      <div
        v-for="job in jobs"
        :key="job.encryptJobId"
        class="job-card"
        :class="getStatusClass(getJobStatus(job.encryptJobId).status)"
        @click="openJobDetail(job)"
      >
        <!-- 状态指示器 -->
        <div class="job-status">
          <el-tag
            :type="getJobStatus(job.encryptJobId).status === 'success' ? 'success'
                  : getJobStatus(job.encryptJobId).status === 'error' ? 'danger'
                  : getJobStatus(job.encryptJobId).status === 'warn' ? 'warning'
                  : getJobStatus(job.encryptJobId).status === 'running' ? 'primary'
                  : 'info'"
            size="small"
          >
            {{ getStatusText(getJobStatus(job.encryptJobId).status, getJobStatus(job.encryptJobId).msg) }}
          </el-tag>
        </div>

        <!-- 卡片头部 -->
        <div class="card-header">
          <div class="job-title">
            {{ job.jobName }}
          </div>
          <div class="job-salary" :style="`color: ${getSalaryColor(job.jobSalary)}`">
            {{ job.jobSalary }}
          </div>
        </div>

        <!-- 职位标签 -->
        <div class="job-labels">
          <el-tag
            v-for="label in job.jobLabels.slice(0, isMobile ? 3 : 5)"
            :key="label"
            size="small"
            :type="getLabelType(label)"
          >
            {{ label }}
          </el-tag>
        </div>

        <!-- 公司信息 -->
        <div class="company-info">
          <div class="company-header">
            <img
              v-if="job.brandLogo"
              :src="job.brandLogo"
              :alt="job.brandName"
              class="company-logo"
              @error="$event.target.style.display = 'none'"
            >
            <div class="company-details">
              <div class="company-name">
                {{ job.brandName }}
              </div>
              <div class="company-meta">
                <span v-if="job.brandStage">{{ formatStage(job.brandStage) }}</span>
                <span v-if="job.brandScale">{{ formatScale(job.brandScale) }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 位置信息 -->
        <div class="location-info">
          <el-icon><Location /></el-icon>
          <span>{{ job.cityName }}</span>
          <span v-if="job.districtName">·{{ job.districtName }}</span>
          <span v-if="job.businessName">·{{ job.businessName }}</span>
        </div>

        <!-- HR信息 -->
        <div class="boss-info">
          <img
            v-if="job.bossAvatar"
            :src="job.bossAvatar"
            :alt="job.bossName"
            class="boss-avatar"
            @error="$event.target.style.display = 'none'"
          >
          <div class="boss-details">
            <span class="boss-name">{{ job.bossName }}</span>
            <span class="boss-title">{{ job.bossTitle }}</span>
          </div>
          <div class="boss-status">
            <el-badge
              :value="job.bossOnline ? '在线' : ''"
              :type="job.bossOnline ? 'success' : 'info'"
            />
          </div>
        </div>

        <!-- 学历要求 -->
        <div class="requirements">
          <el-tag size="small" type="info">
            {{ job.jobExperience }}
          </el-tag>
          <el-tag size="small" type="primary">
            {{ job.jobDegree }}
          </el-tag>
        </div>
      </div>
    </div>

    <!-- 控制栏 -->
    <div v-if="!loading" class="controls">
      <ElSwitch
        v-model="autoScroll"
        inline-prompt
        active-text="自动滚动"
        inactive-text="自动滚动"
        size="small"
      />
      <span class="job-count">共 {{ jobs.length }} 个职位</span>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.school-recruit-cards {
  order: -1;
}

.loading-container {
  padding: 20px;
}

.card-grid {
  display: flex;
  gap: 1rem;
  overflow-x: auto;
  scrollbar-color: #c6c6c6 #e9e9e9;
  scrollbar-gutter: stable;
  padding: 1rem 0;
  margin: 0;
  color: #000;
  -webkit-overflow-scrolling: touch;

  &::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }

  &::-webkit-scrollbar-thumb {
    background: #434343;
    border-radius: 6px;
    box-shadow: inset 2px 2px 2px hsla(0, 0%, 100%, 0.25),
      inset -2px -2px 2px rgba(0, 0, 0, 0.25);
  }

  &::-webkit-scrollbar-track {
    background: #f1f1f1;
  }

  /* 移动端优化 */
  @media (max-width: 768px) {
    gap: 0.5rem;
    padding: 0.5rem 0;
  }
}

.job-card {
  min-width: 280px;
  max-width: 320px;
  background: #fff;
  border-radius: 12px;
  padding: 16px;
  border: 1px solid #e4e7ed;
  cursor: pointer;
  transition: all 0.3s ease;
  flex-shrink: 0;

  &:hover {
    transform: translateY(-4px);
    box-shadow: 0 8px 25px rgba(0, 0, 0, 0.15);
    border-color: #409eff;
  }

  /* 移动端优化 */
  @media (max-width: 768px) {
    min-width: 240px;
    max-width: 280px;
    padding: 12px;
    border-radius: 8px;
  }
}

.card-header {
  margin-bottom: 12px;

  .job-title {
    font-size: 16px;
    font-weight: 600;
    color: #303133;
    line-height: 1.4;
    margin-bottom: 8px;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;

    @media (max-width: 768px) {
      font-size: 14px;
    }
  }

  .job-salary {
    font-size: 18px;
    font-weight: 700;
    line-height: 1;

    @media (max-width: 768px) {
      font-size: 16px;
    }
  }
}

.job-labels {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;

  @media (max-width: 768px) {
    gap: 4px;
    margin-bottom: 8px;
  }
}

.company-info {
  margin-bottom: 12px;

  .company-header {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .company-logo {
    width: 32px;
    height: 32px;
    border-radius: 6px;
    object-fit: cover;

    @media (max-width: 768px) {
      width: 28px;
      height: 28px;
    }
  }

  .company-details {
    flex: 1;
  }

  .company-name {
    font-size: 14px;
    font-weight: 500;
    color: #303133;
    line-height: 1.3;

    @media (max-width: 768px) {
      font-size: 13px;
    }
  }

  .company-meta {
    font-size: 12px;
    color: #909399;
    margin-top: 2px;

    span:not(:last-child)::after {
      content: ' · ';
      margin: 0 2px;
    }
  }
}

.location-info {
  display: flex;
  align-items: center;
  font-size: 12px;
  color: #606266;
  margin-bottom: 12px;
  gap: 4px;

  .el-icon {
    font-size: 14px;
  }

  @media (max-width: 768px) {
    font-size: 11px;
  }
}

.boss-info {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;

  .boss-avatar {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    object-fit: cover;
  }

  .boss-details {
    flex: 1;
    font-size: 12px;

    .boss-name {
      color: #303133;
      font-weight: 500;
    }

    .boss-title {
      color: #909399;
      margin-left: 6px;
    }
  }

  .boss-status {
    font-size: 10px;
  }

  @media (max-width: 768px) {
    .boss-details {
      font-size: 11px;
    }
  }
}

.requirements {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.controls {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
  padding: 8px 0;
  border-top: 1px solid #e4e7ed;

  .job-count {
    font-size: 12px;
    color: #909399;
  }
}

/* 深色模式适配 */
html.dark {
  .card-grid {
    scrollbar-color: #666 #201c29;
    color: #fff;

    &::-webkit-scrollbar-thumb {
      background: #434343;
    }

    &::-webkit-scrollbar-track {
      background: #2a2a2a;
    }
  }

  .job-card {
    background: #2a2a2a;
    border-color: #4c4d4f;

    &:hover {
      border-color: #409eff;
      box-shadow: 0 8px 25px rgba(0, 0, 0, 0.3);
    }

    .job-title,
    .company-name,
    .boss-name {
      color: #e5eaf3;
    }

    .location-info,
    .company-meta,
    .boss-title {
      color: #a3a6ad;
    }
  }

  .controls {
    border-top-color: #4c4d4f;

    .job-count {
      color: #a3a6ad;
    }
  }
}

/* 状态相关样式 */
.job-status {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 1;

  @media (max-width: 768px) {
    top: 6px;
    right: 6px;
  }
}

.job-card {
  position: relative;

  /* 不同状态的卡片样式 */
  &.status-wait {
    border-left: 4px solid #909399;
  }

  &.status-running {
    border-left: 4px solid #409eff;
    animation: pulse 2s infinite;
  }

  &.status-success {
    border-left: 4px solid #67c23a;
    background: linear-gradient(135deg, #fff 0%, #f0f9ff 100%);
  }

  &.status-error {
    border-left: 4px solid #f56c6c;
    background: linear-gradient(135deg, #fff 0%, #fef0f0 100%);
  }

  &.status-warn {
    border-left: 4px solid #e6a23c;
    background: linear-gradient(135deg, #fff 0%, #fdf6ec 100%);
  }
}

/* 脉冲动画 */
@keyframes pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(64, 158, 255, 0.4);
  }
  70% {
    box-shadow: 0 0 0 10px rgba(64, 158, 255, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(64, 158, 255, 0);
  }
}
</style>
