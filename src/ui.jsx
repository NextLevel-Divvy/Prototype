import { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react'
import { ChevronLeft, UserRound, Crown } from 'lucide-react'

export const won = n => '₩' + Number(n).toLocaleString('ko-KR')
export const STATUS = { open: '모집중', reserved: '예약중', closed: '모집완료' }
export const go = h => { location.hash = h }
// 앱 안에서 몇 번째 화면인지 기록해 둡니다. 공유 링크로 바로 들어온 첫 화면에서 뒤로 가면 앱 밖이 아니라 fallback으로 갑니다.
let depth = history.state?.depth ?? 0
history.replaceState({ depth }, '')
addEventListener('hashchange', () => {
  depth = history.state?.depth ?? depth + 1
  history.replaceState({ depth }, '')
})
// 지금 화면을 기록에 남기지 않고 다른 화면으로 바꿉니다.
export const swap = h => { if (location.hash.slice(1) !== h) { depth--; location.replace('#' + h) } }
export const back = fallback => { depth > 0 ? history.back() : swap(fallback) }

export const ago = t => {
  const m = Math.floor((Date.now() - new Date(t)) / 60000)
  if (m < 1) return '방금 전'
  if (m < 60) return m + '분 전'
  if (m < 1440) return Math.floor(m / 60) + '시간 전'
  if (m < 10080) return Math.floor(m / 1440) + '일 전'
  return new Date(t).toLocaleDateString('ko-KR')
}
export const clock = t => new Date(t).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })
export const day = t => new Date(t).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })

let show
export const toast = m => show?.(m)
export function Toaster() {
  const [m, set] = useState({ text: '' })
  const timer = useRef(), box = useRef()
  show = text => { set({ text }); clearTimeout(timer.current); timer.current = setTimeout(() => set({ text: '' }), 3200) }
  // 열려 있는 시트(dialog)에 가려지지 않도록 매번 맨 위 레이어로 올립니다.
  useLayoutEffect(() => {
    const el = box.current
    if (!el.showPopover) return
    if (el.matches(':popover-open')) el.hidePopover()
    if (m.text) el.showPopover()
  }, [m])
  return <div ref={box} className="toast" role="status" popover="manual" hidden={!m.text}>{m.text}</div>
}

// 서버 호출 버튼: 처리 중 중복 클릭을 막고 오류를 알려줍니다.
export function Action({ run, children, className = 'primary', disabled, ...p }) {
  const [busy, set] = useState(false)
  return <button type="button" {...p} className={className} disabled={busy || disabled} aria-busy={busy} onClick={async () => {
    set(true)
    try { await run() } catch (e) { toast(e.message) } finally { set(false) }
  }}>{busy ? '처리 중…' : children}</button>
}

export function useLoad(fn, deps, every) {
  const [s, set] = useState({ data: null, error: '' })
  const ref = useRef(fn); ref.current = fn
  const seq = useRef(0)
  const reload = useCallback(async () => {
    const n = ++seq.current
    try { const data = await ref.current(); if (n === seq.current) set({ data, error: '' }) }
    // 연결이 잠깐 끊기면 이전 화면을 유지하고, 볼 권한이 사라졌으면 비웁니다.
    catch (e) { if (n === seq.current) set(o => ({ data: /들어갈 수 없/.test(e.message) ? null : o.data, error: e.message })) }
  }, [])
  useEffect(() => {
    set({ data: null, error: '' }); reload()
    const again = () => document.visibilityState === 'visible' && reload()
    document.addEventListener('visibilitychange', again)
    const t = every && setInterval(again, every)
    return () => { seq.current++; clearInterval(t); document.removeEventListener('visibilitychange', again) }
  }, deps)
  return { ...s, reload }
}

export function Pending({ error, reload }) {
  return error
    ? <div className="empty"><p>{error}</p><button className="line" onClick={reload}>다시 시도</button></div>
    : <div className="empty" aria-busy="true"><p>불러오는 중…</p></div>
}

export const Top = ({ title, onBack, right }) => <header className="top">
  {onBack ? <button className="icon" aria-label="뒤로" onClick={onBack}><ChevronLeft /></button> : <span />}
  <h1>{title}</h1>{right || <span />}
</header>

export function Sheet({ title, onClose, children }) {
  const ref = useRef()
  useEffect(() => { const d = ref.current; d.showModal(); return () => d.close() }, [])
  return <dialog ref={ref} className="sheet" aria-label={title} onCancel={e => { e.preventDefault(); onClose() }}
    onClick={e => e.target === ref.current && onClose()}><div>
      <button className="grip" aria-label="닫기" onClick={onClose} />{children}</div></dialog>
}

export function Confirm({ title, body, label, danger, run, onClose }) {
  return <Sheet title={title} onClose={onClose}><h2>{title}</h2><p className="muted">{body}</p>
    <div className="two"><button className="gray" onClick={onClose}>돌아가기</button>
      <Action className={danger ? 'danger' : 'primary'} run={async () => { await run(); onClose() }}>{label}</Action></div></Sheet>
}

export const Avatar = ({ host, size = 36 }) => <span className="avatar" style={{ width: size, height: size }}>
  <UserRound size={size * .72} fill="#fff" stroke="#fff" />{host && <i title="총대"><Crown size={11} fill="#fff" stroke="#fff" /></i>}</span>

const TINTS = ['#e9b7a8', '#a9c4e4', '#b9d8b4', '#d6bde3', '#efd08a', '#a6d4d1', '#e6b3c8', '#c3c6d6']
export const Face = ({ name, size = 30 }) => {
  const h = [...name].reduce((a, c) => a + c.charCodeAt(0), 0)
  return <span className="face" aria-hidden="true" style={{ width: size, height: size, background: TINTS[h % TINTS.length], fontSize: size * .38 }}>{name.slice(0, 1)}</span>
}
export const Badge = ({ s }) => <span className={'badge ' + s}>{STATUS[s]}</span>
export const PostBadge = ({ s }) => <span className={'badge ' + (s === 'open' ? 'open' : 'closed')}>{s === 'open' ? '모집 중' : s === 'done' ? '거래 완료' : '거래 취소'}</span>
