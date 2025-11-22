import type { MyJobListData, JobStatus } from '@/stores/jobs'
import { jobList } from '@/stores/jobs'
import { useUser, type UserInfo } from '@/stores/user'
import { logger } from '@/utils/logger'
import { getSafeToken } from '@/utils'
import { ElMessage } from 'element-plus'
import { ref } from 'vue'

/**
 * 秋招用户信息接口
 */
export interface SchoolRecruitUserInfo {
  uid: number
  userId: number
  name: string
  encryptUserId: string
}

/**
 * 秋招职位数据接口
 */
export interface SchoolRecruitJob {
  encryptJobId: string
  itemId: number
  lid: string
  jobName: string
  jobSalary: string
  jobExperience: string
  jobDegree: string
  optimal: number
  rcdReason: string
  jobLabels: string[]
  cityName: string
  districtName: string
  businessName: string | null
  distance: string
  jobUrl: string
  securityId: string
  encryptBossId: string | null
  bossName: string
  bossTitle: string
  bossAvatar: string
  bossOnline: boolean
  activeInfo: string
  branName: string | null
  brandName: string
  brandLogo: string
  brandStage: string
  brandScale: string
  brandIndustry: string | null
  live: boolean
  liveRoomUrl: string
  encryptLiveId: string
}

/**
 * 秋招API响应接口
 */
export interface SchoolRecruitApiResponse {
  code: number
  message: string
  zpData: {
    hasMore: boolean
    jobList: SchoolRecruitJob[]
    lid: string
    totalJob: number
  }
}

/**
 * 秋招数据管理composable
 */
export function useSchoolRecruitData() {
  const schoolRecruitJobs = ref<SchoolRecruitJob[]>([])
  const isLoading = ref(false)
  const currentPage = ref(1)
  const hasMore = ref(true)
  const totalJobs = ref(0)

  // 秋招页面用户信息缓存
  const schoolRecruitUserInfo = ref<SchoolRecruitUserInfo | null>(null)

  const _user = useUser()

  /**
   * 同步用户信息到useUser store中，确保其他组件能正确获取用户ID
   */
  async function syncUserInfoToStore(userInfo: SchoolRecruitUserInfo) {
    try {
      // 设置到全局变量，供useUser().getUserId()使用
      window.__schoolRecruitUserInfo = userInfo

      logger.info('开始同步用户信息到useUser store', {
        userInfo,
        currentStoreInfo: _user.info?.value,
        hasStoreInfo: !!_user.info?.value
      })

      // 尝试同步到useUser的info中
      if (!_user.info?.value) {
        _user.info = ref({
          userId: userInfo.userId,
          identity: 1, // 默认身份
          encryptUserId: userInfo.encryptUserId,
          name: userInfo.name,
          showName: userInfo.name,
          tinyAvatar: '',
          largeAvatar: '',
          token: getTokenFromCookie() || '',
          isHunter: false,
          clientIP: '',
          email: null,
          phone: null,
          brandName: null,
          doubleIdentity: false,
          recruit: false,
          agentRecruit: false,
          industryCostTag: 0,
          gender: 0,
          trueMan: false,
          studentFlag: true, // 秋招用户默认为学生
          completeDayStatus: false,
          complete: false,
          multiExpect: false, // 修正属性名
        } as UserInfo)

        logger.info('创建了新的用户信息到store中', _user.info.value)
      } else {
        // 更新现有用户信息
        const oldInfo = { ..._user.info.value }
        _user.info.value.userId = userInfo.userId
        _user.info.value.encryptUserId = userInfo.encryptUserId
        _user.info.value.name = userInfo.name
        _user.info.value.showName = userInfo.name

        logger.info('更新了现有用户信息到store中', {
          oldInfo,
          newInfo: _user.info.value
        })
      }

      // 验证同步结果
      const verifyUserId = _user.getUserId()
      logger.info('用户信息已同步到useUser store', {
        syncUserId: userInfo.userId,
        userName: userInfo.name,
        storeUserId: _user.info?.value?.userId,
        getUserIdResult: verifyUserId,
        globalUserInfo: window.__schoolRecruitUserInfo,
        syncSuccess: verifyUserId === userInfo.userId
      })

      // 如果验证失败，记录警告
      if (verifyUserId !== userInfo.userId) {
        logger.warn('用户信息同步后验证失败', {
          expected: userInfo.userId,
          actual: verifyUserId
        })
      }
    } catch (error) {
      logger.error('同步用户信息到store失败', { error, userInfo, stack: error instanceof Error ? error.stack : undefined })
      // 不抛出错误，让调用者能继续执行
    }
  }

  /**
   * 获取秋招页面用户信息
   * 尝试从多个来源获取用户ID，优先级：缓存 > 标准方式 > API > token解析
   */
  async function fetchUserInfo(): Promise<SchoolRecruitUserInfo> {
    // 如果已有缓存，直接返回
    if (schoolRecruitUserInfo.value) {
      logger.debug('返回缓存的用户信息', schoolRecruitUserInfo.value)
      return schoolRecruitUserInfo.value
    }

    // 尝试从标准方式获取用户信息（useUser中的getUserId）
    try {
      const userId = _user.getUserId()
      if (userId && _user.info?.value) {
        const userInfo: SchoolRecruitUserInfo = {
          uid: Number(userId),
          userId: Number(userId),
          name: _user.info.value.showName || _user.info.value.name || '用户',
          encryptUserId: _user.info.value.encryptUserId || '',
        }
        schoolRecruitUserInfo.value = userInfo
        logger.info('通过标准方式获取用户信息成功', userInfo)
        return userInfo
      }
    } catch (error) {
      logger.warn('标准方式获取用户信息失败', { error })
    }

    // 尝试从window._PAGE获取
    try {
      if (window._PAGE?.uid || window._PAGE?.userId) {
        const uid = window._PAGE.uid || window._PAGE.userId
        const userInfo: SchoolRecruitUserInfo = {
          uid: Number(uid),
          userId: Number(uid),
          name: (window._PAGE as any)?.userName || window._PAGE?.name || '用户',
          encryptUserId: window._PAGE.encryptUserId || '',
        }
        schoolRecruitUserInfo.value = userInfo

        // ✨ 关键修复：同步用户信息到useUser store
        await syncUserInfoToStore(userInfo)

        logger.info('通过window._PAGE获取用户信息成功', userInfo)
        return userInfo
      }
    } catch (error) {
      logger.warn('通过window._PAGE获取用户信息失败', { error })
    }

    const token = getTokenFromCookie()
    if (!token) {
      throw new Error('未找到登录token，无法获取用户信息')
    }

    try {
      // 尝试调用用户信息API，增加重试机制
      for (let i = 0; i < 3; i++) {
        try {
          const response = await fetch('https://www.zhipin.com/wapi/zpuser/wap/getUserInfo.json', {
            method: 'GET',
            headers: {
              'Accept': 'application/json, text/plain, */*',
              'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
              'zp_token': token,
            },
            credentials: 'include',
          })

          if (response.ok) {
            const data = await response.json()
            if (data.code === 0 && data.zpData) {
              const userInfo: SchoolRecruitUserInfo = {
                uid: data.zpData.userId || data.zpData.uid,
                userId: data.zpData.userId,
                name: data.zpData.name || data.zpData.showName,
                encryptUserId: data.zpData.encryptUserId || '',
              }
              schoolRecruitUserInfo.value = userInfo

              // ✨ 关键修复：同步用户信息到useUser store
              await syncUserInfoToStore(userInfo)

              logger.info('通过API获取用户信息成功', userInfo)
              return userInfo
            }
          }
          break // 如果响应正常但数据不对，不要重试
        } catch (error) {
          logger.warn(`API获取用户信息失败，第${i + 1}次尝试`, { error })
          if (i === 2) {
            // 最后一次尝试也失败了，记录错误
            logger.warn('API获取用户信息失败，尝试备用方案', { error })
          }
          // 延迟一下再重试
          if (i < 2) {
            await new Promise(resolve => setTimeout(resolve, 1000))
          }
        }
      }
    } catch (error) {
      logger.warn('API获取用户信息失败，尝试备用方案', { error })
    }

    try {
      // 备用方案：从简历API获取用户信息
      const response = await fetch('https://www.zhipin.com/wapi/zpgeek/resume/geek/preview/data.json', {
        method: 'GET',
        headers: {
          'Accept': 'application/json, text/plain, */*',
          'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
          'zp_token': token,
        },
        credentials: 'include',
      })

      if (response.ok) {
        const data = await response.json()
        if (data.code === 0 && data.zpData?.baseInfo) {
          // 从简历数据中提取用户ID（可能需要从其他地方获取）
          const userInfo: SchoolRecruitUserInfo = {
            uid: data.zpData.geekId || Date.now(), // 使用geekId或临时ID
            userId: data.zpData.geekId || Date.now(),
            name: data.zpData.baseInfo.nickName || data.zpData.baseInfo.name || '秋招用户',
            encryptUserId: data.zpData.encryptGeekId || '',
          }
          schoolRecruitUserInfo.value = userInfo

          // ✨ 关键修复：同步用户信息到useUser store
          await syncUserInfoToStore(userInfo)

          logger.info('通过简历API获取用户信息成功', userInfo)
          return userInfo
        }
      }
    } catch (error) {
      logger.warn('简历API获取用户信息失败', { error })
    }

    // 最终备用方案：生成基于cookie的稳定用户信息
    try {
      // 尝试从cookie中解析出用户ID
      const cookies = document.cookie.split(';')
      let cookieUserId = null

      for (const cookie of cookies) {
        const [key, value] = cookie.trim().split('=')
        if (key === '__a' && value) {
          // __a cookie通常包含用户ID信息，格式类似：userid.timestamp.xxx
          const parts = value.split('.')
          if (parts.length >= 1 && parts[0]) {
            cookieUserId = Number(parts[0])
            break
          }
        }
      }

      const fallbackUserInfo: SchoolRecruitUserInfo = {
        uid: cookieUserId || Date.now(), // 优先使用cookie中的用户ID，否则使用时间戳
        userId: cookieUserId || Date.now(),
        name: '秋招用户',
        encryptUserId: `temp_${cookieUserId || Date.now()}`,
      }
      schoolRecruitUserInfo.value = fallbackUserInfo

      // ✨ 关键修复：同步用户信息到useUser store
      await syncUserInfoToStore(fallbackUserInfo)

      logger.warn('使用备用用户信息', { fallbackUserInfo, cookieUserId })
      return fallbackUserInfo
    } catch (error) {
      logger.error('备用方案也失败，使用最基础的临时信息', { error })
      const basicUserInfo: SchoolRecruitUserInfo = {
        uid: Date.now(),
        userId: Date.now(),
        name: '秋招用户',
        encryptUserId: `temp_${Date.now()}`,
      }
      schoolRecruitUserInfo.value = basicUserInfo

      // ✨ 关键修复：同步用户信息到useUser store
      await syncUserInfoToStore(basicUserInfo)

      return basicUserInfo
    }
  }
  function getTokenFromCookie(): string | null {
    // 使用统一的安全token获取方法
    return getSafeToken()
  }

  /**
   * 动态获取当前页面的scene参数
   */
  function getSceneFromUrl(): string {
    try {
      const url = new URL(window.location.href)
      const scene = url.searchParams.get('scene')
      return scene || '550' // 默认为550
    } catch (error) {
      logger.warn('获取scene参数失败，使用默认值550', { error })
      return '550'
    }
  }

  /**
   * 获取秋招职位列表
   * @param page 页码
   * @returns API响应数据
   */
  async function fetchSchoolRecruitJobs(page: number = 1): Promise<SchoolRecruitApiResponse> {
    const token = getTokenFromCookie()
    if (!token) {
      throw new Error('未找到登录token，请先登录Boss直聘')
    }

    // 动态获取scene参数
    const scene = getSceneFromUrl()
    logger.debug('使用scene参数', { scene, currentUrl: window.location.href })

    const url = new URL('/wapi/zpgeek/schoolrecruit/joblist.json', 'https://www.zhipin.com')
    url.searchParams.set('scene', scene)
    url.searchParams.set('specialId', '550001')
    url.searchParams.set('tab', '4')
    url.searchParams.set('cityCode', '')
    url.searchParams.set('industry', '')
    url.searchParams.set('scale', '0')
    url.searchParams.set('positionCode', '')
    url.searchParams.set('page', page.toString())
    url.searchParams.set('_t', Date.now().toString())

    logger.debug('秋招API请求', { url: url.toString(), page, token })

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'Accept': 'application/json, text/plain, */*',
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
        'Referer': window.location.href, // 使用当前页面URL作为Referer
        'zp_token': token,
      },
      credentials: 'include',
    })

    if (!response.ok) {
      throw new Error(`HTTP错误: ${response.status} ${response.statusText}`)
    }

    const data: SchoolRecruitApiResponse = await response.json()

    if (data.code !== 0) {
      throw new Error(`API错误: ${data.message}`)
    }

    return data
  }

  /**
   * 同步数据到Job Store，便于投递功能使用
   */
  async function syncToJobStore() {
    try {
      const deliverableJobs = getDeliverableJobs()

      // 将秋招职位数据注入到jobList中
      jobList._list.value = deliverableJobs

      logger.info('秋招职位数据已同步到Job Store', {
        jobCount: deliverableJobs.length,
        firstJob: deliverableJobs[0]?.jobName,
      })

      return deliverableJobs
    }
    catch (error) {
      logger.error('同步秋招数据到Job Store失败', { error })
      throw error
    }
  }

  /**
   * 预先为缺失encryptBossId的职位获取这个信息
   * @param jobs 秋招职位列表
   */
  async function prefetchEncryptBossIds(jobs: SchoolRecruitJob[]): Promise<void> {
    const jobsNeedingBossId = jobs.filter(job => !job.encryptBossId)

    if (jobsNeedingBossId.length === 0) {
      logger.debug('所有职位都已有encryptBossId，无需预获取')
      return
    }

    logger.info('开始预获取缺失的encryptBossId', {
      totalJobs: jobs.length,
      needingBossId: jobsNeedingBossId.length,
      jobs: jobsNeedingBossId.map(j => ({ jobName: j.jobName, encryptJobId: j.encryptJobId }))
    })

    // 批量处理，避免过度并发
    const batchSize = 3 // 每批处理3个
    const batches = []
    for (let i = 0; i < jobsNeedingBossId.length; i += batchSize) {
      batches.push(jobsNeedingBossId.slice(i, i + batchSize))
    }

    let successCount = 0
    let failCount = 0

    for (const batch of batches) {
      // 并行处理当前批次
      const batchPromises = batch.map(async (job) => {
        try {
          const jobDetailInfo = await fetchJobDetailInfo(job.encryptJobId)
          if (jobDetailInfo?.user_id) {
            // 直接更新原始job对象的encryptBossId
            job.encryptBossId = jobDetailInfo.user_id
            logger.debug('成功预获取encryptBossId', {
              encryptJobId: job.encryptJobId,
              jobName: job.jobName,
              encryptBossId: jobDetailInfo.user_id
            })
            successCount++
          } else {
            logger.warn('职位详情页未找到user_id', {
              encryptJobId: job.encryptJobId,
              jobName: job.jobName
            })
            failCount++
          }
        } catch (error) {
          logger.warn('预获取encryptBossId失败', {
            encryptJobId: job.encryptJobId,
            jobName: job.jobName,
            error
          })
          failCount++
        }
      })

      // 等待当前批次完成
      await Promise.all(batchPromises)

      // 批次间短暂延迟，避免请求过于频繁
      if (batches.indexOf(batch) < batches.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 500))
      }
    }

    logger.info('encryptBossId预获取完成', {
      总职位数: jobs.length,
      需要获取数: jobsNeedingBossId.length,
      成功获取数: successCount,
      失败数: failCount,
      成功率: `${Math.round((successCount / jobsNeedingBossId.length) * 100)}%`
    })
  }

  /**
   * 加载秋招职位数据并同步到Job Store
   * @param page 页码，默认为1
   * @param append 是否追加到现有数据，默认为false
   */
  async function loadSchoolRecruitJobs(page: number = 1, append: boolean = false) {
    try {
      isLoading.value = true

      const data = await fetchSchoolRecruitJobs(page)

      logger.info('秋招数据加载成功', {
        page,
        jobCount: data.zpData.jobList.length,
        totalJobs: data.zpData.totalJob,
        hasMore: data.zpData.hasMore,
      })

      if (append && page > 1) {
        schoolRecruitJobs.value.push(...data.zpData.jobList)
      }
      else {
        schoolRecruitJobs.value = data.zpData.jobList
      }

      currentPage.value = page
      hasMore.value = data.zpData.hasMore
      totalJobs.value = data.zpData.totalJob

      // 🔧 新增：预先获取缺失的encryptBossId
      await prefetchEncryptBossIds(data.zpData.jobList)

      // 同步到Job Store，便于投递功能使用
      await syncToJobStore()

      ElMessage.success(`加载${data.zpData.jobList.length}个秋招职位`)

      return data.zpData.jobList
    }
    catch (error) {
      logger.error('加载秋招数据失败', { error, page })
      ElMessage.error(`加载秋招数据失败: ${error instanceof Error ? error.message : '未知错误'}`)
      throw error
    }
    finally {
      isLoading.value = false
    }
  }

  /**
   * 智能分页加载：在投递过程中自动加载下一页
   * 当当前页面的职位都处理完成且还有更多页面时，自动加载下一页数据
   */
  async function autoLoadNextPageIfNeeded(): Promise<boolean> {
    // 检查是否还有更多页面
    if (!hasMore.value || isLoading.value) {
      logger.debug('没有更多页面或正在加载中，跳过自动分页', {
        hasMore: hasMore.value,
        isLoading: isLoading.value,
        currentPage: currentPage.value
      })
      return false
    }

    // 检查当前页的职位是否都处理完成（非等待状态）
    // 只有状态为 'wait' 或 'running' 的职位才算作未处理
    // 'success', 'warn', 'error' 等状态都算作已处理，可以翻页
    const currentJobs = schoolRecruitJobs.value
    const unprocessedJobs = currentJobs.filter(job => {
      const deliverableJob = convertToMyJobListData(job)
      const status = deliverableJob.status.status
      return status === 'wait' || status === 'running'
    })

    if (unprocessedJobs.length > 0) {
      logger.debug('当前页还有未处理的职位，暂不加载下一页', {
        unprocessedCount: unprocessedJobs.length,
        totalJobs: currentJobs.length
      })
      return false
    }

    logger.info('当前页职位已全部处理，自动加载下一页', {
      currentPage: currentPage.value,
      processedJobs: currentJobs.length
    })

    try {
      const nextPage = currentPage.value + 1
      await loadSchoolRecruitJobs(nextPage, true) // append=true 追加数据
      return true
    } catch (error) {
      logger.error('自动加载下一页失败', { error, targetPage: currentPage.value + 1 })
      return false
    }
  }

  /**
   * 刷新数据
   */
  async function refreshJobs() {
    currentPage.value = 1
    hasMore.value = true
    await loadSchoolRecruitJobs(1, false)
  }

  // 职位状态管理Map
  const jobStatusMap = ref<Map<string, { status: JobStatus; msg: string }>>(new Map())

  /**
   * 将秋招职位转换为标准的MyJobListData格式
   * @param schoolJob 秋招职位数据
   * @returns 标准职位数据格式
   */
  function convertToMyJobListData(schoolJob: SchoolRecruitJob): MyJobListData {
    // 从状态Map中获取当前状态，如果没有则使用默认状态
    const currentStatus = jobStatusMap.value.get(schoolJob.encryptJobId) || { status: 'wait' as JobStatus, msg: '等待处理' }

    return {
      encryptJobId: schoolJob.encryptJobId,
      jobName: schoolJob.jobName,
      salaryDesc: schoolJob.jobSalary,
      jobLabels: schoolJob.jobLabels,
      brandName: schoolJob.brandName,
      cityName: schoolJob.cityName,
      areaDistrict: schoolJob.districtName || '',
      businessDistrict: schoolJob.businessName || '',
      jobDegree: schoolJob.jobDegree,
      jobExperience: schoolJob.jobExperience,
      brandLogo: schoolJob.brandLogo,
      brandStageName: schoolJob.brandStage,
      brandScaleName: schoolJob.brandScale,
      brandIndustry: schoolJob.brandIndustry || '',
      bossName: schoolJob.bossName,
      bossTitle: schoolJob.bossTitle,
      bossAvatar: schoolJob.bossAvatar,
      securityId: schoolJob.securityId,
      lid: schoolJob.lid,
      // 为了兼容原有系统，添加一些必要的字段
      expectId: 0,
      bossCert: 3,
      encryptBossId: schoolJob.encryptBossId || '',
      goldHunter: 0,
      bossOnline: schoolJob.bossOnline,
      jobValidStatus: 1,
      iconWord: '',
      skills: schoolJob.jobLabels,
      daysPerWeekDesc: '',
      leastMonthDesc: '',
      jobType: 0,
      proxyJob: 0,
      proxyType: 0,
      anonymous: 0,
      outland: 0,
      optimal: schoolJob.optimal,
      iconFlagList: [],
      itemId: schoolJob.itemId,
      city: 0, // cityCode -> city
      isShield: 0,
      atsDirectPost: false,
      gps: { longitude: 0, latitude: 0 },
      lastModifyTime: Date.now(),
      encryptBrandId: '', // 可能需要从brandName映射
      welfareList: [],
      industry: 0,
      contact: false,
      status: {
        status: currentStatus.status,
        msg: currentStatus.msg,
        setStatus: (status: JobStatus, msg?: string) => {
          // 更新状态Map
          jobStatusMap.value.set(schoolJob.encryptJobId, { status, msg: msg || '处理完成' })
          logger.debug('设置职位状态', { encryptJobId: schoolJob.encryptJobId, status, msg })
        },
      },
      // 提供获取卡片信息的方法，用于投递流程
      getCard: async (): Promise<bossZpCardData> => {
        const { requestCard } = await import('@/composables/useApplying/utils')
        try {
          // 获取基础的card信息
          const cardResponse = await requestCard({
            securityId: schoolJob.securityId,
            lid: schoolJob.lid
          })

          let cardData = cardResponse.data.zpData.jobCard

          // 为秋招页面补充必要的信息
          // 这样活跃度过滤器就不会因为 activeTimeDesc 为 undefined 而失败
          if (!cardData.activeTimeDesc) {
            cardData = {
              ...cardData,
              // 基于HR在线状态提供基础的活跃度信息
              activeTimeDesc: schoolJob.bossOnline ? '在线' : '离线'
            } as bossZpCardData
          }

          // 🔧 关键修复：补充秋招页面缺失的 encryptUserId 和 friendStatus
          // 这是投递功能必需的字段，用于获取boss详细信息
          if (!cardData.encryptUserId && schoolJob.encryptBossId) {
            cardData = {
              ...cardData,
              encryptUserId: schoolJob.encryptBossId
            } as bossZpCardData
          } else if (!cardData.encryptUserId) {
            // 如果 encryptBossId 也没有，尝试从详情页面获取
            logger.warn('秋招页面缺少 encryptUserId，尝试从详情页面获取', {
              encryptJobId: schoolJob.encryptJobId,
              bossName: schoolJob.bossName
            })

            try {
              // 🔧 从job详情页面解析 _jobInfo 中的 user_id
              const jobDetailInfo = await fetchJobDetailInfo(schoolJob.encryptJobId)

              if (jobDetailInfo?.user_id) {
                cardData = {
                  ...cardData,
                  encryptUserId: jobDetailInfo.user_id
                } as bossZpCardData

                logger.info('通过详情页面成功获取 encryptUserId', {
                  encryptJobId: schoolJob.encryptJobId,
                  encryptUserId: jobDetailInfo.user_id
                })
              } else {
                // 最后的备用方案：使用 bossName + brandName 的hash作为临时ID
                const tempId = `school_recruit_${btoa(schoolJob.bossName + '_' + schoolJob.brandName).replace(/[^a-zA-Z0-9]/g, '').slice(0, 20)}`
                cardData = {
                  ...cardData,
                  encryptUserId: tempId
                } as bossZpCardData

                logger.info('使用备用encryptUserId', {
                  encryptJobId: schoolJob.encryptJobId,
                  tempId,
                  bossName: schoolJob.bossName
                })
              }
            } catch (detailError) {
              logger.warn('获取详情页面信息失败，使用备用方案', { detailError })

              // 最后的备用方案
              const tempId = `school_recruit_${btoa(schoolJob.bossName + '_' + schoolJob.brandName).replace(/[^a-zA-Z0-9]/g, '').slice(0, 20)}`
              cardData = {
                ...cardData,
                encryptUserId: tempId
              } as bossZpCardData

              logger.info('使用备用encryptUserId', {
                encryptJobId: schoolJob.encryptJobId,
                tempId,
                bossName: schoolJob.bossName
              })
            }
          }

          // 🔧 补充好友状态信息，默认设置为未建立好友关系
          if (cardData.friendStatus === undefined || cardData.friendStatus === null) {
            cardData = {
              ...cardData,
              friendStatus: 0  // 0表示非好友状态
            } as bossZpCardData
          }

          logger.debug('获取秋招页面卡片信息成功', {
            encryptJobId: schoolJob.encryptJobId,
            hasActiveTimeDesc: !!cardData.activeTimeDesc,
            bossOnline: schoolJob.bossOnline
          })

          return cardData
        } catch (error) {
          logger.error('获取卡片信息失败', { encryptJobId: schoolJob.encryptJobId, error })
          throw error
        }
      },
    }
  }

  /**
   * 获取所有可投递的职位（转换为标准格式）
   */
  function getDeliverableJobs(): MyJobListData[] {
    return schoolRecruitJobs.value.map(convertToMyJobListData)
  }

  /**
   * 从job详情页面获取完整的职位信息，包括encryptBossId
   * @param encryptJobId 职位加密ID
   * @returns 包含user_id等信息的对象
   */
  async function fetchJobDetailInfo(encryptJobId: string): Promise<{ user_id?: string; [key: string]: any } | null> {
    try {
      const detailUrl = `https://www.zhipin.com/job_detail/${encryptJobId}.html`

      logger.debug('开始获取job详情页面信息', {
        detailUrl,
        encryptJobId
      })

      const detailResponse = await fetch(detailUrl, {
        method: 'GET',
        credentials: 'include',
        headers: {
          'User-Agent': navigator.userAgent,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        }
      })

      if (!detailResponse.ok) {
        logger.warn('获取job详情页面失败', {
          status: detailResponse.status,
          statusText: detailResponse.statusText,
          encryptJobId
        })
        return null
      }

      const detailHtml = await detailResponse.text()

      // 尝试从页面中解析出 window._jobInfo 数据
      const jobInfoMatch = detailHtml.match(/window\._jobInfo\s*=\s*({.*?});/)
      if (jobInfoMatch && jobInfoMatch[1]) {
        try {
          const jobInfo = JSON.parse(jobInfoMatch[1])
          logger.debug('成功解析job详情页面 _jobInfo', {
            encryptJobId,
            hasUserId: !!jobInfo.user_id,
            jobInfoKeys: Object.keys(jobInfo)
          })
          return jobInfo
        } catch (parseError) {
          logger.warn('解析job详情页面 _jobInfo JSON失败', {
            parseError,
            encryptJobId,
            matchedContent: jobInfoMatch[1].substring(0, 200)
          })
        }
      } else {
        logger.warn('job详情页面中未找到 _jobInfo', {
          encryptJobId,
          htmlLength: detailHtml.length
        })
      }

      return null
    } catch (error) {
      logger.error('获取job详情页面信息异常', {
        error,
        encryptJobId,
        errorMessage: error instanceof Error ? error.message : '未知错误'
      })
      return null
    }
  }

  return {
    schoolRecruitJobs,
    isLoading,
    currentPage,
    hasMore,
    totalJobs,
    schoolRecruitUserInfo,
    fetchUserInfo,
    loadSchoolRecruitJobs,
    autoLoadNextPageIfNeeded,
    refreshJobs,
    convertToMyJobListData,
    getDeliverableJobs,
    syncToJobStore,
    jobStatusMap,
    prefetchEncryptBossIds,
  }
}

// 🔧 为投递流程提供全局访问的自动分页功能
// 在 window 对象上设置全局函数，供 useDeliver 调用
if (typeof window !== 'undefined') {
  let schoolRecruitDataInstance: ReturnType<typeof useSchoolRecruitData> | null = null

  // 获取 schoolRecruitData 实例的辅助函数
  function getSchoolRecruitDataInstance() {
    if (!schoolRecruitDataInstance) {
      schoolRecruitDataInstance = useSchoolRecruitData()
    }
    return schoolRecruitDataInstance
  }

  // 设置全局自动分页函数
  window.__schoolRecruitAutoLoad = async (): Promise<boolean> => {
    try {
      const instance = getSchoolRecruitDataInstance()
      return await instance.autoLoadNextPageIfNeeded()
    } catch (error) {
      console.error('秋招自动分页失败', error)
      return false
    }
  }

  // 设置全局刷新函数
  window.__schoolRecruitRefresh = async (): Promise<void> => {
    try {
      const instance = getSchoolRecruitDataInstance()
      await instance.refreshJobs()
    } catch (error) {
      console.error('秋招数据刷新失败', error)
    }
  }

  // 设置全局数据同步函数
  window.__schoolRecruitSync = async (): Promise<void> => {
    try {
      const instance = getSchoolRecruitDataInstance()
      await instance.syncToJobStore()
    } catch (error) {
      console.error('秋招数据同步失败', error)
    }
  }
}
