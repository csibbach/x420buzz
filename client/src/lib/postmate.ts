export const messageType = 'application/x-postmate-v1+json'

export const maxHandshakeRequests = 5

let _messageId = 0

export const generateNewMessageId = () => ++_messageId

export const log = (...args: any[]) => Postmate.debug ? console.log(...args) : null

export const resolveOrigin = (url: string): string => {
  const a = document.createElement('a')
  a.href = url
  const protocol = a.protocol.length > 4 ? a.protocol : window.location.protocol
  const host = a.host.length ? ((a.port === '80' || a.port === '443') ? a.hostname : a.host) : window.location.host
  return a.origin || `${protocol}//${host}`
}

const messageTypes: Record<string, number> = {
  handshake: 1,
  'handshake-reply': 1,
  call: 1,
  emit: 1,
  reply: 1,
  request: 1,
}

export const sanitize = (message: MessageEvent, allowedOrigin: string | boolean): boolean => {
  if (
    typeof allowedOrigin === 'string' &&
    message.origin !== allowedOrigin
  ) return false
  if (!message.data) return false
  if (
    typeof message.data === 'object' &&
    !('postmate' in message.data)
  ) return false
  if (message.data.type !== messageType) return false
  if (!messageTypes[message.data.postmate]) return false
  return true
}

export const resolveValue = (model: Record<string, any>, property: string): Promise<any> => {
  const unwrappedContext = typeof model[property] === 'function'
    ? model[property]() : model[property]
  return Postmate.Promise.resolve(unwrappedContext)
}

export interface ParentAPIInfo {
  parent: Window
  frame: HTMLIFrameElement
  child: Window
  childOrigin: string
}

export class ParentAPI {
  parent: Window
  frame: HTMLIFrameElement
  child: Window
  childOrigin: string
  events: Record<string, ((data: any) => void)[]>
  listener: (e: MessageEvent) => void

  constructor(info: ParentAPIInfo) {
    this.parent = info.parent
    this.frame = info.frame
    this.child = info.child
    this.childOrigin = info.childOrigin
    this.events = {}

    log('Parent: Registering API')
    log('Parent: Awaiting messages...')

    this.listener = (e: MessageEvent) => {
      if (!sanitize(e, this.childOrigin)) return

      const { data, name } = (((e || {}) as any).data || {}).value || {}

      if (e.data.postmate === 'emit') {
        log(`Parent: Received event emission: ${name}`)
        if (name in this.events) {
          this.events[name].forEach(callback => {
            callback.call(this, data)
          })
        }
      }
    }

    this.parent.addEventListener('message', this.listener, false)
    log('Parent: Awaiting event emissions from Child')
  }

  get(property: string): Promise<any> {
    return new Postmate.Promise((resolve: (value: any) => void) => {
      const uid = generateNewMessageId()
      const transact = (e: MessageEvent) => {
        if (e.data.uid === uid && e.data.postmate === 'reply') {
          this.parent.removeEventListener('message', transact, false)
          resolve(e.data.value)
        }
      }

      this.parent.addEventListener('message', transact, false)

      this.child.postMessage({
        postmate: 'request',
        type: messageType,
        property,
        uid,
      }, this.childOrigin)
    })
  }

  call(property: string, data?: any): void {
    this.child.postMessage({
      postmate: 'call',
      type: messageType,
      property,
      data,
    }, this.childOrigin)
  }

  on(eventName: string, callback: (data: any) => void): void {
    if (!this.events[eventName]) {
      this.events[eventName] = []
    }
    this.events[eventName].push(callback)
  }

  destroy(): void {
    log('Parent: Destroying Postmate instance')
    window.removeEventListener('message', this.listener, false)
    this.frame.parentNode?.removeChild(this.frame)
  }
}

export interface PostmateOptions {
  container?: HTMLElement
  model?: Record<string, any>
  url: string
  name?: string
  classListArray?: string[]
}

class Postmate {
  static debug = false
  static Promise: PromiseConstructor = window.Promise

  parent: Window
  frame: HTMLIFrameElement
  child: Window
  model: Record<string, any>
  childOrigin?: string

  constructor(options: PostmateOptions) {
    const {
      container = document.body,
      model,
      url,
      name,
      classListArray = [],
    } = options
    this.parent = window
    this.frame = document.createElement('iframe')
    this.frame.name = name || ''
    this.frame.classList.add(...classListArray)
    this.frame.setAttribute(
      "allow",
      "publickey-credentials-get; publickey-credentials-create"
    )
    container.appendChild(this.frame)
    this.child = this.frame.contentWindow || (this.frame.contentDocument as any)?.parentWindow
    this.model = model || {}
  }

  static create(options: PostmateOptions): Promise<ParentAPI> {
    const instance = new Postmate(options)
    return instance.sendHandshake(options.url)
  }

  sendHandshake(url: string): Promise<ParentAPI> {
    const childOrigin = resolveOrigin(url)
    let attempt = 0
    let responseInterval: ReturnType<typeof setInterval>
    return new Postmate.Promise((resolve, reject) => {
      const reply = (e: MessageEvent) => {
        if (!sanitize(e, childOrigin)) return false
        if (e.data.postmate === 'handshake-reply') {
          clearInterval(responseInterval)
          log('Parent: Received handshake reply from Child')
          this.parent.removeEventListener('message', reply, false)
          this.childOrigin = e.origin
          log('Parent: Saving Child origin', this.childOrigin)
          return resolve(new ParentAPI({
            parent: this.parent,
            frame: this.frame,
            child: this.child,
            childOrigin: this.childOrigin,
          }))
        }

        log('Parent: Invalid handshake reply')
        return reject('Failed handshake')
      }

      this.parent.addEventListener('message', reply, false)

      const doSend = () => {
        attempt++
        log(`Parent: Sending handshake attempt ${attempt}`, { childOrigin })
        this.child.postMessage({
          postmate: 'handshake',
          type: messageType,
          model: this.model,
        }, childOrigin)

        if (attempt === maxHandshakeRequests) {
          clearInterval(responseInterval)
        }
      }

      const loaded = () => {
        doSend()
        responseInterval = setInterval(doSend, 500)
      }

      this.frame.addEventListener('load', loaded)

      log('Parent: Loading frame', { url })
      this.frame.src = url
    })
  }
}

export { Postmate }
export default Postmate
