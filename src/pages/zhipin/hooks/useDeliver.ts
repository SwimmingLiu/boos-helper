import type { MyJobListData } from '@/stores/jobs'
import type { logData, logErr } from '@/stores/log'
import { cachePipelineResult, createHandle, sendPublishReq } from '@/composables/useApplying'
import { useCommon } from '@/composables/useCommon'

import { useStatistics } from '@/composables/useStatistics'
import { useConf } from '@/stores/conf'
import { jobList } from '@/stores/jobs'
import { useLog } from '@/stores/log'
import { errMap, UnknownError } from '@/types/deliverError'
import { delay, notification } from '@/utils'
import { logger } from '@/utils/logger'
import { ElMessage } from 'element-plus'
import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useDeliver = defineStore('zhipin/deliver', () => {
  const total = ref(0)
  const current = ref(0)
  const currentData = ref<MyJobListData>()
  const log = useLog()
  const statistics = useStatistics()
  const common = useCommon()
  const conf = useConf()

  async function jobListHandle() {
    log.info('获取岗位', `本次获取到 ${jobList._list.value.length} 个`)
    total.value = jobList._list.value.length

    // 秋招页面专用：预检查用户信息
    if (window.location.href.includes('/mpa/v3/html/user/school-recruit-company')) {
      const { useSchoolRecruitData } = await import('../school-recruit/useSchoolRecruitData')
      const { fetchUserInfo } = useSchoolRecruitData()
      try {
        logger.info('开始投递前用户信息预检查')
        const userInfo = await fetchUserInfo()
        window.__schoolRecruitUserInfo = userInfo
        logger.info('用户信息预检查通过', userInfo)
      } catch (error) {
        logger.error('投递前用户信息预检查失败', error)
        ElMessage.error('用户信息获取失败，请刷新页面后重试')
        return
      }
    }

    const chandle = await createHandle()
    jobList._list.value.forEach((v) => {
      switch (v.status.status) {
        case 'success':
        case 'warn':
          break
        case 'pending':
        case 'wait':
        case 'running':
        case 'error':
        default:
          v.status.setStatus('wait', '等待中')
      }
    })
    for (const [index, data] of jobList._list.value.entries()) {
      current.value = index
      if (common.deliverStop) {
        log.info('暂停投递', `剩余 ${jobList._list.value.length - index} 个未处理`)
        return
      }
      if (data.status.status !== 'wait')
        continue

      try {
        data.status.setStatus('running', '处理中')
        currentData.value = data
        const ctx: logData = { listData: data }
        try {
          for (const h of chandle.before) {
            await h({ data }, ctx)
          }
          await sendPublishReq(data)
          for (const h of chandle.after) {
            await h({ data }, ctx)
          }
          log.add(data, null, ctx, ctx.message)
          statistics.todayData.success++
          data.status.setStatus('success', '投递成功')
          logger.warn('成功', ctx)
          ctx.state = '成功'
          if (statistics.todayData.success >= conf.formData.deliveryLimit.value) {
            if (conf.formData.notification.value) {
              await notification(`投递到达上限 ${conf.formData.deliveryLimit.value}，已暂停投递`)
            }
            ElMessage.info(`投递到达上限 ${conf.formData.deliveryLimit.value}，已暂停投递`)
            common.deliverStop = true
            return
          }
        }
        catch (e: any) {
          if (!errMap.has(e?.name as string)) {
          // eslint-disable-next-line no-ex-assign
            e = new UnknownError(`预期外:${e.message}`, { cause: e })
          }
          // 针对秋招页面提供更详细的错误信息
          if (window.location.href.includes('/mpa/v3/html/user/school-recruit-company')) {
            logger.error('秋招页面投递处理失败', {
              jobName: data.jobName,
              brandName: data.brandName,
              errorName: e.name,
              errorMessage: e.message,
              errorStack: e.stack,
              userData: window.__schoolRecruitUserInfo,
              jobData: data
            })
          } else {
            logger.warn('标准页面投递处理失败', {
              errorName: e.name,
              errorMessage: e.message,
              jobName: data.jobName
            })
          }

          data.status.setStatus(e.state === 'warning' ? 'warn' : 'error', e.name as string ?? '没有消息')
          log.add(data, e as logErr, ctx)
          logger.warn('过滤', ctx)
          ctx.state = '过滤'
          ctx.err = e.message ?? ''
        }
      }
      catch (e) {
        data.status.setStatus('error', '未知报错')
        logger.error('未知报错', e, data)
        if (conf.formData.notification.value) {
          await notification('未知报错')
        }
        ElMessage.error('未知报错')
      }
      finally {
        // 缓存Pipeline处理结果
        try {
          await cachePipelineResult(
            data.encryptJobId,
            data.jobName || '',
            data.brandName || '',
            data.status.status,
            data.status.msg || '处理完成',
          )
        }
        catch (cacheError) {
          logger.warn('缓存Pipeline结果失败', cacheError)
        }

        statistics.todayData.total++
        await delay(conf.formData.delay.deliveryInterval)
      }
    }

    // 秋招页面专用：当前页处理完成后，尝试自动加载下一页
    if (window.location.href.includes('/mpa/v3/html/user/school-recruit-company') && !common.deliverStop) {
      try {
        // 尝试调用秋招页面的自动分页功能
        const schoolRecruitAutoLoad = window.__schoolRecruitAutoLoad
        if (schoolRecruitAutoLoad) {
          const hasLoadedNext = await schoolRecruitAutoLoad()
          if (hasLoadedNext) {
            logger.info('秋招自动分页：成功加载下一页，准备继续投递')
            // 延迟一下让新数据同步到jobList
            await delay(1000)
            // 递归调用自己来处理新的一页数据
            if (!common.deliverStop && jobList._list.value.length > total.value) {
              await jobListHandle()
            }
          } else {
            logger.info('秋招自动分页：没有更多页面或条件不满足，投递完成')
          }
        }
      } catch (error) {
        logger.error('秋招自动分页失败', error)
      }
    }
  }
  return {
    createHandle,
    jobListHandle,
    total,
    current,
    currentData,
  }
})
