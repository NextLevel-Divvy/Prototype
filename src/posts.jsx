import { useEffect, useMemo, useState } from 'react'
import { ArrowUpDown, Bookmark, Check, Plus, Search, Share2, X, ImageOff, Sparkles } from 'lucide-react'
import { rpc, upload, photoUrl, demo } from './api'
import { GROUPS, findGroup, detectGroup } from './groups'
import { Action, Avatar, Badge, Face, Pending, PostBadge, Sheet, STATUS, Top, ago, back, go, toast, useLoad, won } from './ui'
import { GroupDot } from './account'

export const Thumb = ({ path }) => path ? <img className="thumb" src={photoUrl(path)} alt="" loading="lazy" /> : <span className="thumb none"><ImageOff size={20} /></span>
const openCount = p => p.slots.filter(s => s.status === 'open').length

function Card({ p }) {
  const n = openCount(p)
  return <a className="card post" href={'#post/' + p.id}>
    <div className="head"><Thumb path={p.photos[0]} /><div><time>{ago(p.created_at)}</time><small>{p.seller_nick}</small><b>{p.title}</b>
      {p.status !== 'open' || !n ? <span className="badge closed">{p.status === 'cancelled' ? '거래 취소' : '모집완료'}</span> : n <= 2 && p.slots.length > 2 ? <span className="hot">마감임박</span> : null}</div></div>
    <ul>{p.slots.map(s => <li key={s.id} className={s.status}><b>{s.name}</b><span><i>● {STATUS[s.status]}</i><strong>{won(s.price)}</strong></span></li>)}</ul></a>
}

export function Feed({ me, saved }) {
  const { data, error, reload } = useLoad(() => rpc('posts_list'), [], 30000)
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('')
  const [member, setMember] = useState('')
  const [cheap, setCheap] = useState(false)
  const chips = me.bias.filter(b => !group || b.group === group).flatMap(b => b.members.map(m => [b.group, m]))
  const list = useMemo(() => {
    const [mg, mn] = member ? JSON.parse(member) : []
    const low = p => Math.min(...p.slots.filter(s => s.status === 'open').map(s => s.price))
    const t = q.trim().toLowerCase()
    const r = (data || []).filter(p => saved ? p.bookmarked : (!group || p.group_name === group)
      && (!mn || (p.group_name === mg && p.slots.some(s => s.name === mn)))
      && (!t || [p.title, p.group_name, p.seller_nick, ...(findGroup(p.group_name)?.alias || []), ...p.slots.map(s => s.name)].some(x => x.toLowerCase().includes(t))))
    return cheap ? r.sort((a, b) => low(a) - low(b)) : r
  }, [data, q, group, member, cheap, saved])
  const filtered = q || group || member
  return <>
    {saved ? <Top title="북마크" onBack={() => back('my')} /> : <div className="feedhead">
      <div className="row"><img src={import.meta.env.BASE_URL + 'logo.png'} alt="Divvy" height="30" /><a className="icon" href="#saved" aria-label="북마크"><Bookmark size={22} /></a></div>
      <label className="search"><Search size={17} /><input type="search" aria-label="분철 검색" placeholder="원하는 분철을 검색해 보세요." value={q} onChange={e => setQ(e.target.value)} /></label>
      <div className="stories"><a href="#bias" aria-label="최애 추가"><span className="dot add"><Plus /></span></a>
        {me.bias.map(b => <button key={b.group} aria-pressed={group === b.group} onClick={() => { setGroup(group === b.group ? '' : b.group); setMember('') }}><GroupDot name={b.group} size={58} />{b.group}</button>)}</div>
      <div className="bias"><div className="row"><b>내 최애 분철 보기</b><a href="#bias">최애 편집</a></div>
        <div className="pills">{chips.map(([g, m]) => { const k = JSON.stringify([g, m]); return <button key={k} aria-pressed={member === k} onClick={() => setMember(member === k ? '' : k)}><Face name={m} size={24} />{m}</button> })}</div></div>
    </div>}
    <div className="stack feed">
      {!saved && <button className="sort" onClick={() => setCheap(!cheap)}>{cheap ? '낮은 가격순' : '최신 등록순'}<ArrowUpDown size={13} /></button>}
      {!data ? <Pending error={error} reload={reload} /> : list.length ? list.map(p => <Card key={p.id} p={p} />)
        : <div className="empty"><p>{saved ? '북마크한 분철이 없어요.' : filtered ? '조건에 맞는 분철이 없어요.' : '아직 올라온 분철이 없어요. 첫 분철을 열어보세요.'}</p>
          {filtered && !saved && <button className="line" onClick={() => { setQ(''); setGroup(''); setMember('') }}>전체 보기</button>}</div>}
    </div>
    {!saved && <a className="fab" href="#write"><Plus size={18} />글쓰기</a>}
  </>
}

export function Detail({ me, id }) {
  const { data: p, error, reload } = useLoad(() => rpc('post_get', { p_post: id }), [id], 10000)
  useEffect(() => { rpc('post_get', { p_post: id, p_view: true }).catch(() => {}) }, [id])
  const [sheet, setSheet] = useState(false)
  const [pick, setPick] = useState('')
  const [shot, setShot] = useState(0)
  if (!p) return <><Top title="" onBack={() => back('')} /><Pending error={error} reload={reload} /></>
  const mine = p.seller === me.id, n = openCount(p), chosen = p.slots.find(s => s.id === pick && s.status === 'open')
  const share = async () => { if (demo) return toast('게시글 링크는 실제 배포 후에 공유할 수 있어요.'); try { await navigator.clipboard.writeText(location.href); toast('링크를 복사했어요.') } catch { toast('주소창의 링크를 복사해 주세요.') } }
  return <main className="detail">
    <div className="hero"><button className="icon" aria-label="뒤로" onClick={() => back('')}>‹</button><button className="icon share" aria-label="링크 복사" onClick={share}><Share2 size={19} /></button>
      {p.photos.length ? <div className="shots" onScroll={e => setShot(Math.round(e.target.scrollLeft / e.target.clientWidth))}>{p.photos.map((x, i) => <img key={x} src={photoUrl(x)} alt={`${p.title} 사진 ${i + 1}`} />)}</div> : <span className="noimg"><ImageOff /></span>}
      {p.photos.length > 1 && <em>{shot + 1} / {p.photos.length}</em>}</div>
    <section className="person"><Avatar size={40} /><div><b>{p.seller_nick}</b><small>{p.seller_done ? `완료한 분철 ${p.seller_done}건` : '첫 분철이에요'}</small></div></section>
    <section><div className="row muted"><span>{p.group_name}</span><time>{new Date(p.created_at).toLocaleDateString('ko-KR')}</time></div><h1>{p.title}</h1></section>
    <section>{p.content && <p className="pre">{p.content}</p>}<p className="muted">북마크 {p.bookmarks} · 조회 {p.views}</p></section>
    <section><h2>멤버별 모집 상태</h2><div className="grid">{p.slots.map(s => <div key={s.id} className={'slot ' + s.status}><Face name={s.name} /><div><b>{s.name}</b><small>{won(s.price)}</small></div><Badge s={s.status} /></div>)}</div></section>
    {p.items.length > 0 && <section><h2>분철 구성품</h2><ul className="ticks">{p.items.map(x => <li key={x}><Check size={14} />{x}</li>)}</ul></section>}
    <section><h2>배송 방법</h2>{p.shipping.map(x => <span key={x} className="ship">{x}</span>)}</section>
    <footer className="bar"><Action className="mark" aria-label="북마크" aria-pressed={p.bookmarked} run={async () => { await rpc('toggle_bookmark', { p_post: id }); await reload() }}><Bookmark size={22} fill={p.bookmarked ? '#f4c95d' : 'none'} /></Action>
      {p.member && (mine || p.status !== 'open' || !n) ? <a className="primary" href={'#room/' + id}>채팅방 입장</a>
        : <><button className="primary" disabled={p.status !== 'open' || !n || mine} onClick={() => setSheet(true)}>{p.status !== 'open' || !n ? '모집이 끝났어요' : '분철 멤버 선택'}</button>{p.member && <a className="gray" href={'#room/' + id}>채팅방</a>}</>}</footer>
    {sheet && <Sheet title="멤버 선택" onClose={() => setSheet(false)}><h2>멤버 선택</h2><p className="muted">모집 중인 멤버만 선택할 수 있어요</p>
      <div className="choices" role="radiogroup" aria-label="멤버">{[...p.slots].sort((a, b) => (a.status !== 'open') - (b.status !== 'open')).map(s => <label key={s.id} className={'slot ' + s.status}>
        <Face name={s.name} /><div><b>{s.name}</b><small>{won(s.price)}</small></div><Badge s={s.status} /><input type="radio" name="slot" disabled={s.status !== 'open'} checked={chosen?.id === s.id} onChange={() => setPick(s.id)} /></label>)}</div>
      <button className="primary" disabled={!chosen} onClick={() => go(`join/${id}/${chosen.id}`)}>확인</button></Sheet>}
  </main>
}

export function JoinForm({ id, slot }) {
  const { data: p, error, reload } = useLoad(() => rpc('post_get', { p_post: id }), [id])
  const [f, set] = useState({ recipient: '', phone: '', store: '', request: '', ok: false })
  const on = k => e => set({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const s = p?.slots.find(x => x.id === slot)
  if (!p) return <><Top title="분철 참여하기" onBack={() => back('post/' + id)} /><Pending error={error} reload={reload} /></>
  if (!s) return <><Top title="분철 참여하기" onBack={() => back('post/' + id)} /><div className="empty"><p>선택한 멤버를 찾을 수 없어요.</p></div></>
  return <main className="form"><Top title="분철 참여하기" onBack={() => back('post/' + id)} />
    <div className="slot picked"><Face name={s.name} /><div><b>{s.name}</b><small>{p.title}</small></div><strong>{won(s.price)}</strong></div>
    <label>받으시는 분<input value={f.recipient} onChange={on('recipient')} maxLength={20} autoComplete="name" placeholder="실명으로 입력해 주세요." /></label>
    <label>전화번호<input type="tel" value={f.phone} onChange={on('phone')} maxLength={13} autoComplete="tel" placeholder="010-0000-0000" /></label>
    <label>편의점 지점명<input value={f.store} onChange={on('store')} maxLength={40} placeholder={`예시 ) ${p.shipping[0].slice(0, 2)} 숙대입구점`} /><small>이 분철은 {p.shipping.join(', ')}로 보내요.</small></label>
    <label>요청사항<textarea value={f.request} onChange={on('request')} maxLength={200} rows={3} placeholder="판매자에게 원하는 요청 사항을 적어 주세요." /></label>
    <div className="consent"><label className="check"><input type="checkbox" checked={f.ok} onChange={on('ok')} />(필수) 개인정보 수집·이용과 총대 제공에 동의해요.</label>
      <details><summary>자세히 보기</summary><p>항목: 받는 분 이름, 전화번호, 편의점 지점명, 요청사항<br />목적: 분철 상품 배송과 연락<br />제공받는 사람: 이 분철의 총대 {p.seller_nick}님<br />보관: 참여가 취소되면 바로, 거래가 끝나면 30일 뒤부터 삭제<br />동의하지 않을 수 있지만, 배송 정보가 없으면 참여할 수 없어요.</p></details></div>
    <Action disabled={!f.ok || !f.recipient.trim() || !f.phone.trim() || !f.store.trim()} run={async () => {
      try { await rpc('slot_join', { p_slot: slot, p_recipient: f.recipient, p_phone: f.phone.trim(), p_store: f.store, p_request: f.request, p_consent: f.ok }) }
      catch (e) { if (/먼저 참여|끝난/.test(e.message)) location.replace('#post/' + id); throw e }
      location.replace('#room/' + id)
    }}>참여하고 채팅방 입장</Action>
    <p className="muted">누르는 순간 {s.name} 자리가 예약돼요. 입금 계좌는 채팅방에서 볼 수 있어요.</p></main>
}

export function Write({ me }) {
  const [photos, setPhotos] = useState([])
  const [title, setTitle] = useState('')
  const [group, setGroup] = useState('')
  const [auto, setAuto] = useState(true)
  const [slots, setSlots] = useState([])
  const [extra, setExtra] = useState('')
  const [items, setItems] = useState(['앨범 본체'])
  const [item, setItem] = useState('')
  const [ship, setShip] = useState(['GS 반값택배'])
  const [content, setContent] = useState('')
  const [acc, setAcc] = useState({ bank: '', no: '', holder: '' })
  const [busy, setBusy] = useState(false)

  const chooseGroup = (name, byHand) => {
    setGroup(name); if (byHand) setAuto(false)
    if (name !== group) setSlots((findGroup(name)?.members || []).map(n => ({ name: n, price: '' })))
  }
  const onTitle = v => { setTitle(v); if (auto) { const g = detectGroup(v); if (g && g.name !== group) chooseGroup(g.name) } }
  const addSlot = () => { const n = extra.trim(); if (!n) return; if (slots.some(s => s.name === n)) return toast('이미 있는 멤버예요.'); setSlots([...slots, { name: n, price: '' }]); setExtra('') }
  const addItem = () => { const n = item.trim(); if (n && !items.includes(n)) setItems([...items, n]); setItem('') }
  const pick = async e => {
    const files = [...e.target.files].slice(0, 5 - photos.length); e.target.value = ''; setBusy(true)
    try { for (const file of files) { const path = await upload('photos', me.id, file); setPhotos(x => [...x, path]) } } catch (x) { toast(x.message) } finally { setBusy(false) }
  }
  const submit = async () => {
    const bad = title.trim().length < 2 ? '게시글 제목을 입력해 주세요.' : !group ? '그룹을 골라주세요.' : !slots.length ? '모집할 멤버를 한 명 이상 남겨주세요.'
      : slots.some(s => s.price === '') ? '모든 멤버의 가격을 입력해 주세요. 모집하지 않는 멤버는 X로 빼주세요.' : !ship.length ? '배송 방법을 골라주세요.'
      : acc.bank.trim().length < 2 || acc.holder.trim().length < 2 ? '은행과 예금주를 입력해 주세요.' : !/^[0-9-]{8,25}$/.test(acc.no.trim()) ? '계좌번호를 확인해 주세요.' : ''
    if (bad) throw new Error(bad)
    const id = await rpc('post_create', { p: { title, group_name: group, content, items, shipping: ship, photos, bank: acc.bank, account_no: acc.no, account_holder: acc.holder, slots } })
    location.replace('#room/' + id)
  }
  return <main className="form"><Top title="게시글 작성" onBack={() => back('')} />
    <section><div className="row"><h2>사진 추가</h2><span className="muted">{photos.length} / 5</span></div><div className="uploads">
      {photos.map(x => <span key={x}><img src={photoUrl(x)} alt="추가한 사진" /><button aria-label="사진 빼기" onClick={() => setPhotos(photos.filter(y => y !== x))}><X size={14} /></button></span>)}
      {photos.length < 5 && <label className="add" aria-busy={busy}>{busy ? '올리는 중' : <Plus />}<input type="file" accept="image/*" multiple disabled={busy} onChange={pick} aria-label="사진 추가" /></label>}</div></section>
    <section><label>게시글 제목<input value={title} onChange={e => onTitle(e.target.value)} maxLength={60} placeholder="예시 ) 보넥도 시그 22 분철" /></label></section>
    <section><label>그룹명<span className="inwrap"><select value={group} onChange={e => chooseGroup(e.target.value, true)}><option value="" disabled>그룹을 골라주세요.</option>{GROUPS.map(g => <option key={g.name}>{g.name}</option>)}</select>
      {auto && group && <em className="auto"><Sparkles size={11} />자동 인식됨</em>}</span></label></section>
    {group && <section><h2>멤버별 가격 설정</h2>{slots.map((s, i) => <div className="slot" key={s.name}><Face name={s.name} /><b>{s.name}</b>
      <span className="price">₩<input inputMode="numeric" aria-label={s.name + ' 가격'} placeholder="가격 입력" value={s.price === '' ? '' : Number(s.price).toLocaleString('ko-KR')} onChange={e => { const v = e.target.value.replace(/\D/g, '').slice(0, 7); setSlots(slots.map((x, k) => k === i ? { ...x, price: v && String(Math.min(1000000, +v)) } : x)) }} /></span>
      <button className="icon" aria-label={s.name + ' 빼기'} onClick={() => setSlots(slots.filter((_, k) => k !== i))}><X size={18} /></button></div>)}
      <div className="addrow"><input value={extra} onChange={e => setExtra(e.target.value)} onKeyDown={e => e.key === 'Enter' && !e.nativeEvent.isComposing && addSlot()} maxLength={20} placeholder="멤버 직접 추가" aria-label="멤버 직접 추가" /><button className="primary" onClick={addSlot}>추가</button></div></section>}
    <section><h2>구성품 설정</h2><div className="addrow"><input value={item} onChange={e => setItem(e.target.value)} onKeyDown={e => e.key === 'Enter' && !e.nativeEvent.isComposing && addItem()} maxLength={30} placeholder="추가 구성품 입력" aria-label="추가 구성품" /><button className="primary" onClick={addItem}>추가</button></div>
      <div className="tags">{items.map(x => <button key={x} aria-label={x + ' 빼기'} onClick={() => setItems(items.filter(y => y !== x))}>{x} <X size={12} /></button>)}</div></section>
    <section><h2>배송 방법</h2><div className="toggles">{['GS 반값택배', 'CU 반값택배'].map(x => <button key={x} aria-pressed={ship.includes(x)} onClick={() => setShip(ship.includes(x) ? ship.filter(y => y !== x) : [...ship, x])}>{x}</button>)}</div></section>
    <section><h2>입금 계좌</h2><p className="muted">이 분철에 참여한 사람에게만 채팅방에서 보여요.</p>
      <div className="acc"><input aria-label="은행" placeholder="은행" maxLength={20} value={acc.bank} onChange={e => setAcc({ ...acc, bank: e.target.value })} /><input aria-label="예금주" placeholder="예금주" maxLength={20} value={acc.holder} onChange={e => setAcc({ ...acc, holder: e.target.value })} />
        <input aria-label="계좌번호" placeholder="계좌번호" inputMode="numeric" maxLength={25} value={acc.no} onChange={e => setAcc({ ...acc, no: e.target.value })} /></div></section>
    <section><label>게시글 내용<textarea rows={4} maxLength={500} value={content} onChange={e => setContent(e.target.value)} placeholder={'자유롭게 원하는 내용을 작성해주세요.\n예 ) 특이사항, 거래 시 유의사항 등'} /></label><p className="muted right">{content.length} / 500</p></section>
    <Action disabled={busy} run={submit}>분철 게시글 등록하기</Action></main>
}
