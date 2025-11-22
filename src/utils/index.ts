import { sendMessage } from './message'
import { logger } from './logger'

// 安全的cookie获取函数，支持多种获取方式
export function getSafeToken(): string | null {
  let token: string | null = null

  try {
    // 尝试使用window.Cookie.get()
    if (window?.Cookie?.get) {
      token = window.Cookie.get('bst')
    }
  } catch (error) {
    logger.warn('使用window.Cookie.get获取token失败', { error })
  }

  // 备用方案：使用原生document.cookie
  if (!token) {
    try {
      const getCookieValue = (name: string): string | null => {
        const cookies = document.cookie.split(';')
        for (let cookie of cookies) {
          const [key, value] = cookie.trim().split('=')
          if (key === name) {
            return decodeURIComponent(value)
          }
        }
        return null
      }
      token = getCookieValue('bst') || getCookieValue('zp_token')
    } catch (error) {
      logger.error('使用原生cookie获取token失败', { error })
    }
  }

  if (token) {
    logger.debug('成功获取token', { tokenLength: token.length, source: token.includes('bst') ? 'bst' : 'zp_token' })
  } else {
    logger.error('token获取失败', {
      hasWindowCookie: !!window?.Cookie,
      hasGet: !!window?.Cookie?.get,
      documentCookie: document.cookie ? '存在' : '不存在'
    })
  }

  return token
}

// 通知
export async function notification(content: string, type: 'basic' | 'image' | 'list' | 'progress' = 'basic') {
  return sendMessage('notify', {
    title: 'Boss直聘批量投简历',
    message: content,
    type,
    iconUrl:
      'https://img.bosszhipin.com/beijin/mcs/banner/3e9d37e9effaa2b6daf43f3f03f7cb15cfcd208495d565ef66e7dff9f98764da.jpg',
  })
}

window.__q_notify = notification

// 动画
export function animate({
  duration,
  draw,
  timing,
  end,
  callId,
}: {
  duration: number
  draw: (progress: number) => void
  timing: (timeFraction: number) => number
  callId: (id: number) => void
  end?: () => void
}) {
  const start = performance.now()

  callId(
    requestAnimationFrame(function animate(time) {
      let timeFraction = (time - start) / duration
      if (timeFraction > 1)
        timeFraction = 1

      const progress = timing(timeFraction)

      draw(progress)

      if (timeFraction < 1) {
        callId(requestAnimationFrame(animate))
      }
      else if (end) {
        end()
      }
    }),
  )
}
let delayLoadId: number | undefined

// 延迟
export async function delay(s: number) {
  loader({ ms: s * 1000 })
  return new Promise(resolve => setTimeout(resolve, s * 1000))
}

// 加载进度条
export function loader({ ms = 10000, color = '#54f98d', onDone = () => {} }) {
  let load = document.querySelector<HTMLDivElement>('#loader')
  if (!load) {
    const l = document.createElement('div')
    l.id = 'loader'
    document.querySelector('#header')?.appendChild(l)
    load = l
  }
  load.style.background = color
  if (delayLoadId != null) {
    cancelAnimationFrame(delayLoadId)
    delayLoadId = undefined
  }
  animate({
    duration: ms,
    callId(id) {
      delayLoadId = id
    },
    timing(timeFraction) {
      return timeFraction
    },
    draw(progress) {
      load.style.width = `${progress * 100}%`
    },
    end() {
      load.style.width = '0%'
      onDone()
    },
  })

  return () => {
    if (delayLoadId != null) {
      cancelAnimationFrame(delayLoadId)
      delayLoadId = undefined
    }
    const load = document.querySelector<HTMLDivElement>('#loader')
    if (load)
      load.style.width = '0%'
  }
}

// 获取当前日期
export function getCurDay(currentDate = new Date()) {
  const year = currentDate.getFullYear()
  const month = String(currentDate.getMonth() + 1).padStart(2, '0')
  const day = String(currentDate.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// 获取当前时间
export function getCurTime(currentDate = new Date()) {
  const hours = String(currentDate.getHours() + 1).padStart(2, '0')
  const minutes = String(currentDate.getMinutes() + 1).padStart(2, '0')
  const seconds = String(currentDate.getSeconds()).padStart(2, '0')
  return `${hours}:${minutes}:${seconds}`
}
