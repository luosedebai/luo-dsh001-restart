/**
 * Client half of luo-dsh001-restart: one restart control in the WINDOW title bar,
 * immediately left of the native minimise / maximise / close buttons.
 *
 * Why not a slot: the caption buttons are drawn by Windows (Electron titleBarStyle
 * 'hidden' + titleBarOverlay, height 42), and the web shell only reserves that strip
 * with `padding-top: var(--dsh-windows-titlebar-height)` on `[data-windows-titlebar]`.
 * There is no slot inside that strip, so the button is a plain fixed-position element
 * pinned to it. That also keeps it out of React: no ReactDOM needed, no re-render churn.
 *
 * The button posts to the Host half's `/luo-dsh001-restart/restart` route, which asks
 * Windows to run the restart helper outside the app's process tree. The page disappears
 * a moment later, so the control only needs to look busy until the connection drops.
 */
window.__ModuleLoader__.load({
  id: 'luo-dsh001-restart',
  factory(require) {
    const ZH = /^zh\b/i.test(navigator.language || '')
    const TITLE = ZH
      ? '重启 DeepSeek Harness（本地版）'
      : 'Restart DeepSeek Harness (local build)'
    const FAILED = ZH
      ? '重启失败，详情见 %TEMP%\\luo-dsh001-restart.log'
      : 'Restart failed, see %TEMP%\\luo-dsh001-restart.log'

    const BTN_ID = 'luo-dsh001-restart-titlebar'
    const SPIN = 'luo-dsh001-restart-spin'
    // 系统三颗按钮在 Win11 下共约 138 CSS px；WCO 可用时用 env() 精确算，不用时靠这个兜底
    const CAPTION_FALLBACK = 142

    const CSS = [
      '@keyframes ' + SPIN + '{to{transform:rotate(360deg)}}',
      '.luo-dsh001-tb{position:fixed;top:0;right:' + CAPTION_FALLBACK + 'px;',
      '  height:var(--dsh-windows-titlebar-height,42px);width:36px;margin:0;padding:0;border:none;',
      '  display:inline-flex;align-items:center;justify-content:center;background:transparent;',
      '  color:inherit;opacity:.7;cursor:pointer;border-radius:6px;',
      '  -webkit-app-region:no-drag;z-index:2147483000;',
      '  transition:background .15s ease,opacity .15s ease}',
      '.luo-dsh001-tb:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.18));opacity:1}',
      '.luo-dsh001-tb:focus-visible{outline:2px solid var(--dsw-alias-interactive-primary,#2b7fff);outline-offset:-2px}',
      '.luo-dsh001-tb[data-phase="busy"],.luo-dsh001-tb[data-phase="restarting"]{cursor:progress;opacity:1}',
      '.luo-dsh001-tb[data-phase="failed"]{color:var(--dsw-alias-state-danger-primary,#e5484d);opacity:1}',
      '.luo-dsh001-tb[data-phase="busy"] svg,.luo-dsh001-tb[data-phase="restarting"] svg{animation:' + SPIN + ' .9s linear infinite}',
      // WCO 可用时：按钮右边界贴在「系统按钮左边界」外 6px
      '@supports (top:env(titlebar-area-y)){',
      '  .luo-dsh001-tb{right:calc(100vw - env(titlebar-area-x) - env(titlebar-area-width) + 6px)}',
      '}',
    ].join('\n')

    /** 与旧按钮同一套「圆形箭头」造型，纯 DOM 版。 */
    function glyphSvg(doc) {
      const NS = 'http://www.w3.org/2000/svg'
      const svg = doc.createElementNS(NS, 'svg')
      svg.setAttribute('viewBox', '0 0 16 16')
      svg.setAttribute('width', '16')
      svg.setAttribute('height', '16')
      svg.setAttribute('fill', 'none')
      svg.setAttribute('stroke', 'currentColor')
      svg.setAttribute('stroke-width', '1.6')
      svg.setAttribute('stroke-linecap', 'round')
      svg.setAttribute('stroke-linejoin', 'round')
      svg.setAttribute('aria-hidden', 'true')
      const arc = doc.createElementNS(NS, 'path')
      arc.setAttribute('d', 'M13.2 8a5.2 5.2 0 1 1-1.7-3.9')
      const head = doc.createElementNS(NS, 'path')
      head.setAttribute('d', 'M13.4 2.6v2.9h-2.9')
      svg.appendChild(arc)
      svg.appendChild(head)
      return svg
    }

    function createButton(doc) {
      const btn = doc.createElement('button')
      btn.type = 'button'
      btn.id = BTN_ID
      btn.className = 'luo-dsh001-tb'
      btn.title = TITLE
      btn.setAttribute('aria-label', TITLE)
      btn.dataset.phase = 'idle'
      btn.appendChild(glyphSvg(doc))
      let resetTimer = 0
      btn.addEventListener('click', async () => {
        const phase = btn.dataset.phase
        if (phase === 'busy' || phase === 'restarting') return
        btn.dataset.phase = 'busy'
        try {
          const res = await fetch('/luo-dsh001-restart/restart', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: '{}',
          })
          const body = await res.json().catch(() => ({}))
          if (!res.ok || body.ok !== true) throw new Error(body.reason || ('HTTP ' + res.status))
          // 应用正在退出：保持转圈直到页面消失
          btn.dataset.phase = 'restarting'
        } catch (error) {
          console.warn('[luo-dsh001-restart] restart failed:', error)
          btn.dataset.phase = 'failed'
          btn.title = FAILED
          resetTimer = window.setTimeout(() => {
            btn.dataset.phase = 'idle'
            btn.title = TITLE
          }, 4000)
        }
      })
      // 便于外部清理时顺手清定时器
      btn.__luoDispose = () => { if (resetTimer) window.clearTimeout(resetTimer) }
      return btn
    }

    return {
      inject: [],
      /**
       * 挂载点只有一条规则：窗口上确实存在 `[data-windows-titlebar]` 才挂。
       * 没有它（mac / Linux / 未启用 WCO）就不挂 —— 宁可没有按钮，也不要在页面里飘一个孤儿。
       */
      apply(ctx) {
        const style = document.createElement('style')
        style.setAttribute('data-plugin', 'luo-dsh001-restart')
        style.textContent = CSS
        document.head.appendChild(style)

        function ensure() {
          try {
            const host = document.querySelector('[data-windows-titlebar]')
            const existing = document.getElementById(BTN_ID)
            if (!host) { if (existing) existing.remove(); return }
            if (existing || !document.body) return
            document.body.appendChild(createButton(document))
          } catch (error) {
            console.warn('[luo-dsh001-restart] titlebar button failed:', error)
          }
        }

        ensure()
        // 主题/布局切换可能换掉整个 frame：低频巡检，按钮丢了就补回来
        const timer = window.setInterval(ensure, 2000)

        ctx.effect(() => () => {
          window.clearInterval(timer)
          const el = document.getElementById(BTN_ID)
          if (el) {
            try { if (typeof el.__luoDispose === 'function') el.__luoDispose() } catch (err) {}
            el.remove()
          }
          try { style.remove() } catch (err) {}
        }, 'luo-dsh001-restart: titlebar button teardown')
      },
    }
  },
})
