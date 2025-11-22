import elmGetter from '@/utils/elmGetter'
import { logger } from '@/utils/logger'
import { createPinia } from 'pinia'
import { createApp } from 'vue'
import { useSchoolRecruitData } from './useSchoolRecruitData'
import uiVue from './ui.vue'
import './index.scss'

/**
 * 挂载Vue应用到秋招页面
 */
async function mountVue() {
  logger.info('开始挂载秋招Vue应用')

  // 等待页面主容器元素加载
  const pageContainer = await elmGetter.get('.page-container,.main-container,body')
  logger.info('找到页面容器:', pageContainer.tagName)

  if (document.querySelector('#boss-helper-job')) {
    logger.info('秋招插件已存在，跳过挂载')
    return
  }

  // 创建Vue应用
  // eslint-disable-next-line ts/no-unsafe-argument
  const app = createApp(uiVue)
  app.use(createPinia())

  // 创建插件主容器
  const jobEl = document.createElement('div')
  jobEl.id = 'boss-helper-job'

  // 移动端适配样式
  jobEl.style.cssText = `
    background: #fff;
    border-radius: 12px;
    padding: 16px;
    margin: 10px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    font-size: 14px;
  `

  // 创建工作区域容器（适配移动端）
  const jobWarpEl = document.createElement('div')
  jobWarpEl.id = 'boss-helper-job-warp'
  jobWarpEl.style.cssText = `
    width: 100%;
    max-width: 100%;
    min-width: 280px;
    margin: 0;
    position: relative;
  `

  // 将容器插入页面顶部
  pageContainer.insertBefore(jobWarpEl, pageContainer.firstElementChild)
  jobWarpEl.appendChild(jobEl)

  app.mount(jobEl)

  logger.info('秋招页面插件挂载成功', {
    jobEl: jobEl.id,
    warpEl: jobWarpEl.id,
    mounted: true
  })
}

/**
 * 移除页面广告和无关元素
 */
function removeAd() {
  // 移除侧栏广告
  void elmGetter.rm('.side-bar-box')
  // 移除底部页脚（可选）
  // void elmGetter.rm("#footer-wrapper")

  logger.debug('秋招页面广告清理完成')
}

/**
 * 秋招页面入口函数
 */
export async function run() {
  logger.info('加载秋招页面Hook')

  // 初始化用户信息，确保投递功能能正常获取用户ID
  try {
    const { fetchUserInfo } = useSchoolRecruitData()
    const userInfo = await fetchUserInfo()

    // 将用户信息暴露到全局，供投递功能使用
    window.__schoolRecruitUserInfo = userInfo
    logger.info('秋招页面用户信息初始化成功', userInfo)
  } catch (error) {
    logger.error('秋招页面用户信息初始化失败', error)
    // 不要阻止页面继续加载，稍后可能通过其他方式获取到用户信息
  }

  removeAd()
  return mountVue()
}
