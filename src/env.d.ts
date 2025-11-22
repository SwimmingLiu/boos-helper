interface Window {
  socket: WebSocket
  ChatWebsocket?: {
    send: (e: { toArrayBuffer: () => ArrayBuffer }) => void
  }
  EventBus?: {
    publish: (e: string, ...data: any[]) => void
    subscribe: (e: string, t: (...data: any[]) => void) => void
  }
  _PAGE: {
    isGeekChat: boolean
    // zp_token: string; 7.18 寄！
    userId: number
    identity: number
    encryptUserId: string
    name: string
    showName: string
    tinyAvatar: string
    largeAvatar: string
    token: string
    isHunter: boolean
    clientIP: string
    email: any
    phone: any
    brandName: any
    doubleIdentity: boolean
    recruit: boolean
    agentRecruit: boolean
    industryCostTag: number
    gender: number
    trueMan: boolean
    studentFlag: boolean
    completeDayStatus: boolean
    complete: boolean
    multiExpected: boolean
    uid: number
  }
  Cookie: {
    get: (key: string) => string
  }
  /**
   * 秋招页面专用用户信息
   */
  __schoolRecruitUserInfo?: {
    uid: number
    userId: number
    name: string
    encryptUserId: string
  }
  /**
   * 秋招页面自动分页加载函数
   */
  __schoolRecruitAutoLoad?: () => Promise<boolean>
  [key: string]: any
}

declare const __APP_VERSION__: string
