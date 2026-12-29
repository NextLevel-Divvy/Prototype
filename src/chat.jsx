import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, Image as Img, LogOut, Megaphone, Menu, Navigation, Package, Plus, X, Copy } from 'lucide-react'
import { sb, rpc, upload, chatPhotoUrl } from './api'
import { Action, Avatar, Confirm, Pending, PostBadge, Sheet, Top, ago, back, clock, day, go, swap, toast, useLoad, won } from './ui'
import { Thumb } from './posts'

export function Rooms() {
  const { data, error, reload } = useLoad(() => rpc('rooms'), [], 10000)
  return <><Top title="채팅" />{!data ? <Pending error={error} reload={reload} /> : !data.length
    ? <div className="empty"><p>참여 중인 분철이 없어요.</p><a className="line" href="#">분철 보러 가기</a></div>
    : <ul className="rooms">{data.map(r => <li key={r.id} className={r.status}><a href={'#room/' + r.id}><Thumb path={r.photo} />
      <div><b>{r.title}</b><small>{r.is_seller ? '내가 총대' : r.seller_nick} · {r.joined}/{r.total}명</small><p>{r.last}</p></div>
      <span><time>{ago(r.last_at)}</time>{r.status !== 'open' ? <em className="end">{r.status === 'done' ? '완료' : '취소'}</em> : r.unread > 0 && <em aria-label={`안 읽은 메시지 ${r.unread}개`}>{Math.min(r.unread, 99)}</em>}</span></a></li>)}</ul>}</>
}

const copy = async t => { try { await navigator.clipboard.writeText(t); toast('복사했어요.') } catch { toast('길게 눌러 복사해 주세요.') } }
const progress = j => j.status === 'voided' ? '취소됨' : j.received_at ? '수령 완료' : j.shipped_at ? '배송 중' : j.paid_at ? '발송 준비' : j.reported_at ? '입금 확인 대기' : '입금 대기'

const Photo = ({ path }) => {
  const [src, set] = useState()
  useEffect(() => { let on = true; chatPhotoUrl(path).then(u => on && set(u)); return () => { on = false } }, [path])
  return src ? <a href={src} target="_blank" rel="noreferrer"><img className="shot" src={src} alt="보낸 사진" /></a> : <span className="shot" />
}

function Progress({ j, mine }) {
  const steps = [['입금 확인', j.paid_at], ['발송', j.shipped_at], ['수령', j.received_at]]
  return <div className="progress"><div className="row"><b>{j.slot} <span className="muted">{won(j.price)}</span></b><span className={'state' + (j.status === 'voided' ? ' off' : '')}>{progress(j)}</span></div>
    {j.status === 'active' && <ol>{steps.map(([t, at]) => <li key={t} className={at ? 'on' : ''}>{t}</li>)}</ol>}
    {j.tracking && <button className="copy" onClick={() => copy(j.tracking)}>운송장 {j.tracking} <Copy size={13} /></button>}{mine}</div>
}

export function Room({ me, id, menu }) {
  const { data: r, error, reload } = useLoad(() => rpc('room_get', { p_post: id }), [id], 5000)
  const [text, setText] = useState('')
  const [tray, setTray] = useState(false)
  const [open, setOpen] = useState(true)
  const [sheet, setSheet] = useState(null)
  const [sending, setSending] = useState(false)
  const end = useRef(), near = useRef(true)
  const last = r?.messages.at(-1)?.id

  useEffect(() => {
    // 새 메시지는 실시간으로 받고, 연결이 끊겨도 5초마다 다시 확인합니다.
    const ch = sb.channel('room-' + id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: 'post_id=eq.' + id }, reload).subscribe()
    const f = () => { near.current = innerHeight + scrollY > document.documentElement.scrollHeight - 160 }
    addEventListener('scroll', f, { passive: true })
    return () => { sb.removeChannel(ch); removeEventListener('scroll', f) }
  }, [id])
  useLayoutEffect(() => { if (!menu && near.current) end.current?.scrollIntoView() }, [last, menu, tray, !!r])

  // 총대가 참여를 취소하면 이전 화면(계좌, 입금 버튼)을 남겨두지 않습니다.
  if (/들어갈 수 없/.test(error)) return <><Top title="채팅" onBack={() => go('chats')} /><div className="empty"><p>참여가 취소됐거나 참여 중이 아닌 채팅방이에요.<br />아직 입금하지 않았다면 입금하지 마세요.</p><a className="line" href={'#post/' + id}>분철 글 보기</a></div></>
  if (!r) return <><Top title="채팅" onBack={() => go('chats')} /><Pending error={error} reload={reload} /></>
  const people = [...new Set(r.joins.map(j => j.buyer))].map(b => r.joins.filter(j => j.buyer === b))
  const mine = r.joins.filter(j => j.buyer === me.id)
  const send = async (kind, body) => { near.current = true; await rpc('message_send', { p_post: id, p_kind: kind, p_body: body }); await reload() }
  const submit = async e => {
    e.preventDefault(); const t = text.trim(); if (!t || sending) return
    setSending(true)
    try { await send('text', t); setText('') } catch (x) { toast(x.message) } finally { setSending(false) }
  }
  const pick = async e => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return
    setSending(true)
    try { await send('photo', await upload('chat', id, file)); setTray(false) } catch (x) { toast(x.message) } finally { setSending(false) }
  }
  const act = async (fn, args) => { await rpc(fn, args); await reload() }
  const live = r.status === 'open'
  const due = mine.filter(j => j.status === 'active' && !j.paid_at)
  const sheets = <Sheets {...{ r, sheet, setSheet, act, mine, live, id }} />

  if (menu) return <main className="menu"><Top title="메뉴" onBack={() => back('room/' + id)} /><div className="stack">
    <section className="card"><a className="row title" href={'#post/' + id}><Thumb path={r.photos[0]} /><b>{r.title}</b><PostBadge s={r.status} /></a>
      {r.is_seller && live && <div className="two"><button className="gray" onClick={() => setSheet({ k: 'cancelled' })}>거래 취소</button><button className="primary" onClick={() => setSheet({ k: 'done' })}>거래 완료</button></div>}</section>
    {mine.length > 0 && <section className="card"><h2>내 진행상황</h2>{mine.map(j => <Progress key={j.id} j={j} mine={<BuyerActions {...{ j, act, setSheet, status: r.status }} />} />)}</section>}
    <section className="card"><h2>대화상대 <span className="gold">{people.length + 1}</span></h2><ul className="people">
      <li><Avatar host /><div><b>{r.is_seller && <i className="me">나</i>}{r.seller_nick}</b><small>개설자</small></div></li>
      {people.map(js => <li key={js[0].buyer}><Avatar /><div><b>{js[0].buyer === me.id && <i className="me">나</i>}{js[0].nick}</b>
        {js.map(j => <div className="seat" key={j.id}><small>{j.slot} · {progress(j)}</small>
          {r.is_seller && <button className="info" aria-label={`${j.nick} ${j.slot} 정보 확인`} onClick={() => setSheet({ k: 'buyer', id: j.id })}>정보 확인</button>}</div>)}</div></li>)}</ul></section>
    {!r.is_seller && <button className="card leave" onClick={() => setSheet({ k: 'leave' })}><LogOut size={20} />채팅방 나가기</button>}
  </div>{sheets}</main>

  let prevDay, prev
  return <main className="room"><div className="roomhead"><Top title={r.title} onBack={() => go('chats')} right={<a className="icon" aria-label="메뉴" href={`#room/${id}/menu`}><Menu /></a>} />
    {live && (r.is_seller || due.length > 0) && <div className="notice"><Megaphone size={18} /><div><b>{r.account.bank}: {r.account.no}</b>{open && <><b>예금주: {r.account.holder}</b>
      {due.length > 0 && <small>보낼 금액 {won(due.reduce((a, j) => a + j.price, 0))} · 입금자명은 닉네임 + 멤버명</small>}
      <div className="acts"><button onClick={() => copy(`${r.account.bank} ${r.account.no} ${r.account.holder}`)}>계좌 복사</button>
        {due.filter(j => !j.reported_at).map(j => <Action key={j.id} className="go" run={() => act('pay_report', { p_join: j.id })}>{j.slot} 입금했어요</Action>)}
        {due.some(j => j.reported_at) && <span className="muted">총대의 입금 확인을 기다리고 있어요</span>}</div></>}</div>
      <button className="icon" aria-label={open ? '접기' : '펼치기'} onClick={() => setOpen(!open)}>{open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</button></div>}</div>
    <div className="log" role="log">{r.messages.map(m => {
      const d = day(m.at), newDay = d !== prevDay, self = m.sender === me.id
      const same = !newDay && prev?.sender && prev.sender === m.sender; prevDay = d; prev = m
      const body = m.kind === 'photo' ? <Photo path={m.body} /> : <p>{m.body}</p>
      return <div key={m.id}>{newDay && <time className="date">{d}</time>}
        {m.kind === 'system' ? <p className="sys">{m.body}</p> : <div className={'msg' + (self ? ' self' : '') + (same ? ' same' : '')}>
          {!self && (same ? <i /> : <Avatar host={m.sender === r.seller} />)}<div>{!self && !same && <small>{m.nick}</small>}<div className="line1">{body}<time>{clock(m.at)}</time></div></div></div>}</div>
    })}<div ref={end} className="end" /></div>
    <footer className="compose"><form onSubmit={submit}><button type="button" className="icon" aria-label={tray ? '닫기' : '더 보기'} aria-expanded={tray} onClick={() => setTray(!tray)}>{tray ? <X /> : <Plus />}</button>
      <input value={text} onChange={e => setText(e.target.value)} maxLength={1000} placeholder="메시지를 입력하세요" aria-label="메시지" enterKeyHint="send" /><button className="send" aria-label="보내기" disabled={sending || !text.trim()}><Navigation size={17} fill="currentColor" /></button></form>
      {tray && <div className="tray"><label><span><Img size={22} /></span>사진<input type="file" accept="image/*" onChange={pick} disabled={sending} /></label>
        <button onClick={() => setSheet({ k: r.is_seller ? 'ship' : 'mine' })}><span><Package size={22} /></span>{r.is_seller ? '운송장 번호 공유' : '배송 현황 확인'}</button></div>}</footer>{sheets}</main>
}

const BuyerActions = ({ j, act, setSheet, status }) => j.status !== 'active' ? null : <div className="acts">
  {status === 'open' && !j.paid_at && !j.reported_at && <><button onClick={() => setSheet({ k: 'quit', id: j.id })}>참여 취소</button><Action className="go" run={() => act('pay_report', { p_join: j.id })}>입금했어요</Action></>}
  {j.shipped_at && !j.received_at && <Action className="go" run={() => act('receive', { p_join: j.id })}>잘 받았어요</Action>}</div>

function Track({ j, act }) {
  const [t, set] = useState(j.tracking || '')
  if (!j.paid_at) return <p className="muted">입금을 확인하면 운송장을 넣을 수 있어요.</p>
  return <div className="addrow"><input inputMode="numeric" aria-label={j.nick + ' 운송장 번호'} placeholder="운송장 번호" maxLength={20} value={t} onChange={e => set(e.target.value)} />
    <Action disabled={!t.trim() || t.trim() === j.tracking} run={async () => { await act('set_tracking', { p_join: j.id, p_tracking: t.trim() }); toast('운송장을 공유했어요.') }}>{j.tracking ? '수정' : '공유'}</Action></div>
}

function Sheets({ r, sheet, setSheet, act, mine, live, id }) {
  if (!sheet) return null
  const close = () => setSheet(null), j = r.joins.find(x => x.id === sheet.id)
  const active = r.joins.filter(x => x.status === 'active'), paid = active.filter(x => x.paid_at || x.reported_at).length
  if (sheet.k === 'mine') return <Sheet title="배송 현황" onClose={close}><h2>배송 현황</h2>{mine.map(x => <Progress key={x.id} j={x} mine={<BuyerActions {...{ j: x, act, setSheet, status: r.status }} />} />)}</Sheet>
  if (sheet.k === 'ship') return <Sheet title="운송장 번호 공유" onClose={close}><h2>운송장 번호 공유</h2><p className="muted">번호는 받는 사람에게만 보여요.</p>
    {active.length ? active.map(x => <div className="progress" key={x.id}><b>{x.nick} <span className="muted">{x.slot}</span></b>{live ? <Track j={x} act={act} /> : <p>{x.tracking}</p>}</div>) : <p>아직 참여자가 없어요.</p>}</Sheet>
  if (sheet.k === 'done') return <Confirm title="거래를 완료할까요?" body="모집이 닫히고 되돌릴 수 없어요. 배송 정보는 30일 뒤부터 삭제돼요." label="거래 완료" onClose={close} run={() => act('post_finish', { p_post: id, p_status: 'done' })} />
  if (sheet.k === 'cancelled') return <Confirm danger title="거래를 취소할까요?" body={(paid ? `입금했거나 입금을 알린 참여가 ${paid}건 있어요. 환불은 직접 해주셔야 해요. ` : '') + '모든 참여가 취소되고 배송 정보가 삭제되며, 되돌릴 수 없어요.'} label="거래 취소" onClose={close} run={() => act('post_finish', { p_post: id, p_status: 'cancelled' })} />
  if (sheet.k === 'leave') return <Confirm danger title="채팅방을 나갈까요?" body="다시 들어오거나 대화를 볼 수 없어요. 진행 중인 참여가 있으면 나갈 수 없어요." label="나가기" onClose={close} run={async () => { await rpc('room_leave', { p_post: id }); swap('chats') }} />
  if (!j) return null
  if (sheet.k === 'quit') return <Confirm danger title={j.slot + ' 참여를 취소할까요?'} body="자리가 다시 열리고, 입력한 배송 정보는 바로 삭제돼요." label="참여 취소" onClose={close} run={async () => { await rpc('join_cancel', { p_join: j.id }); if (mine.length === 1) swap('post/' + id); else await act('room_get', { p_post: id }) }} />
  if (sheet.k === 'kick') return <Confirm danger title={`${j.nick}님의 참여를 취소할까요?`} body={(j.paid_at || j.reported_at ? '입금했거나 입금을 알린 참여예요. 환불은 직접 해주셔야 해요. ' : '') + `${j.slot} 자리가 다시 열리고 배송 정보가 삭제돼요.`} label="참여 취소" onClose={close} run={() => act('join_cancel', { p_join: j.id })} />
  return <Sheet title="참여자 정보" onClose={close}><div className="person"><Avatar size={40} /><div><b>{j.nick}</b><small>{j.slot} · {won(j.price)} · {progress(j)}</small></div></div>
    {j.phone ? <dl><dt>받으시는 분</dt><dd>{j.recipient}</dd><dt>전화번호</dt><dd>{j.phone}</dd><dt>편의점 지점명</dt><dd>{j.store}</dd><dt>요청사항</dt><dd>{j.request || '없음'}</dd></dl> : <p className="muted">배송 정보가 삭제됐어요.</p>}
    {live && j.status === 'active' && <>{!j.paid_at ? <Action run={() => act('pay_confirm', { p_join: j.id })}>입금 확인</Action> : <Track j={j} act={act} />}
      {!j.shipped_at && <button className="text danger-text" onClick={() => setSheet({ k: 'kick', id: j.id })}>이 참여 취소하기</button>}</>}</Sheet>
}
