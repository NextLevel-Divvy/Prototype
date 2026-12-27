// 테스트용 가짜 서버. setup.sql의 규칙을 브라우저 안에서 흉내 냅니다. (npm run build -- --mode demo)
// 데이터는 이 브라우저에만 저장되고, 비밀번호는 저장하지도 확인하지도 않습니다.
export const demo = true
export const configured = true
const KEY = 'divvy-demo-1'
const uid = () => 'x' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
const mins = m => new Date(Date.now() - m * 60000).toISOString()
const box = (a, b, c) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#f1f1f3"/><path d="M110 95l45-20v250l-45-22z" fill="${b}"/><path d="M155 75h140v250H155z" fill="${a}"/><circle cx="225" cy="165" r="42" fill="${c}"/><path d="M180 245h90M180 268h60" stroke="${c}" stroke-width="10" stroke-linecap="round"/></svg>`)

function seed() {
  const d = { me: 'u2', seq: 100, users: [
    { id: 'u1', handle: 'seller', nickname: '분철의달인', bias: [{ group: 'BOYNEXTDOOR', members: ['성호'] }] },
    { id: 'u2', handle: 'buyer', nickname: '눈송이', bias: [{ group: 'BOYNEXTDOOR', members: ['리우', '성호'] }, { group: 'TXT', members: ['연준'] }] },
    { id: 'u3', handle: 'songsong', nickname: '송송이', bias: [{ group: 'BOYNEXTDOOR', members: ['태산'] }] }],
    posts: [], joins: [], messages: [], marks: [], reads: {} }
  const post = (id, seller, title, group_name, content, photo, slots, age, items) => {
    d.posts.push({ id, seller, title, group_name, content, items, shipping: ['CU 반값택배'], photos: [photo], bank: '테스트은행', account_no: '0000-00-000000', account_holder: '테스트', status: 'open', views: 12, created_at: mins(age), slots: slots.map(([name, price], i) => ({ id: id + 's' + i, name, price, status: 'open' })) })
    d.messages.push({ id: d.seq++, post_id: id, sender: null, kind: 'system', body: (seller === 'u1' ? '분철의달인' : '송송이') + '님이 단톡방을 만들었어요', at: mins(age) })
  }
  post('p1', 'u1', '보넥도 시그 22 분철', 'BOYNEXTDOOR', '덤 많이 드릴게요\n분철 경험 많습니다', box('#7cc4c0', '#6fa02c', '#f4c95d'), [['리우', 8000], ['운학', 7000], ['태산', 7000], ['명재현', 6000], ['이한', 6000], ['성호', 7000]], 180, ['앨범 본체', '엽서', '포스터'])
  post('p2', 'u3', '투바투 미니앨범 분철 모집', 'TXT', '미개봉 새 상품이에요.', box('#8fb7e8', '#4a6fa5', '#ffffff'), [['수빈', 5000], ['연준', 6000], ['범규', 5500]], 60, ['앨범 본체', '포토카드'])
  const join = (slot, buyer, status, more) => { const p = d.posts.find(p => p.slots.some(s => s.id === slot)); const s = p.slots.find(s => s.id === slot); s.status = status
    d.joins.push({ id: uid(), post_id: p.id, slot_id: slot, buyer, status: 'active', recipient: '테스트', phone: '010-0000-0000', store: 'CU 테스트점', request: '', created_at: mins(90), ...more })
    d.messages.push({ id: d.seq++, post_id: p.id, sender: null, kind: 'system', body: `송송이님이 ${s.name} 자리로 들어왔어요`, at: mins(90) }) }
  join('p1s2', 'u3', 'reserved', { reported_at: mins(80) })
  join('p1s4', 'u3', 'closed', { reported_at: mins(80), paid_at: mins(70) })
  d.messages.push({ id: d.seq++, post_id: 'p1', sender: 'u3', kind: 'text', body: '방금 입금 완료했습니다~!!!', at: mins(80) })
  return d
}
let db
try { db = JSON.parse(localStorage.getItem(KEY)) } catch { /* 저장소를 못 쓰면 메모리로만 동작 */ }
db ||= seed()
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)) } catch { /* 용량 초과 등 */ } }

const listeners = new Set()
const session = () => db.me ? { user: { id: db.me } } : null
const emit = () => listeners.forEach(f => f('CHANGE', session()))
export const switchUser = id => { db.me = id; save(); emit() }
export const resetDemo = () => { db = seed(); save(); location.hash = ''; location.reload() }
export const demoUsers = () => ({ me: db.me, users: db.users })
export const sb = {
  auth: {
    onAuthStateChange: f => { listeners.add(f); setTimeout(() => f('INIT', session())); return { data: { subscription: { unsubscribe: () => listeners.delete(f) } } } },
    signOut: async () => switchUser(null),
  },
  channel: () => { const c = { on: () => c, subscribe: () => c }; return c },
  removeChannel: () => {},
}

const no = m => { throw new Error(m) }
const nick = id => db.users.find(u => u.id === id)?.nickname
const P = id => db.posts.find(p => p.id === id) || no('게시글을 찾을 수 없어요.')
const slotOf = j => P(j.post_id).slots.find(s => s.id === j.slot_id)
const say = (post_id, body) => db.messages.push({ id: db.seq++, post_id, sender: null, kind: 'system', body, at: new Date().toISOString() })
const member = id => P(id).seller === db.me || db.joins.some(j => j.post_id === id && j.buyer === db.me && j.status !== 'cancelled' && !j.has_left)
const inside = id => member(id) || no('이 채팅방에 들어갈 수 없어요.')
const wipe = j => { j.recipient = j.phone = j.store = j.request = null }
const view = ({ bank, account_no, account_holder, ...p }) => ({ ...p, seller_nick: nick(p.seller), seller_done: db.posts.filter(x => x.seller === p.seller && x.status === 'done').length,
  bookmarks: db.marks.filter(m => m[1] === p.id).length, bookmarked: db.marks.some(m => m[0] === db.me && m[1] === p.id), member: member(p.id) })
const lock = (id, role) => {
  const j = db.joins.find(x => x.id === id), p = j && P(j.post_id)
  if (!j || (role === 'buyer' ? j.buyer : p.seller) !== db.me) no('권한이 없어요.')
  if (j.status !== 'active' || !(p.status === 'open' || (p.status === 'done' && role === 'buyer'))) no('이미 끝난 거래예요.')
  return j
}
const now = () => new Date().toISOString()

const fn = {
  me: () => { const u = db.users.find(u => u.id === db.me); return u || null },
  set_bias: ({ p_bias }) => { db.users.find(u => u.id === db.me).bias = p_bias },
  posts_list: () => [...db.posts].sort((a, b) => b.created_at.localeCompare(a.created_at)).map(view),
  post_get: ({ p_post, p_view }) => { const p = P(p_post); if (p_view && p.seller !== db.me) p.views++; return view(p) },
  post_create: ({ p }) => {
    const id = uid()
    db.posts.push({ ...p, id, seller: db.me, title: p.title.trim(), status: 'open', views: 0, created_at: now(), slots: p.slots.map((s, i) => ({ id: id + i, name: s.name, price: +s.price, status: 'open' })) })
    say(id, nick(db.me) + '님이 단톡방을 만들었어요'); return id
  },
  toggle_bookmark: ({ p_post }) => { const i = db.marks.findIndex(m => m[0] === db.me && m[1] === p_post); i < 0 ? db.marks.push([db.me, p_post]) : db.marks.splice(i, 1) },
  slot_join: a => {
    if (!a.p_consent) no('개인정보 수집·이용에 동의해 주세요.')
    if (a.p_recipient.trim().length < 2) no('받으시는 분 이름을 확인해 주세요.')
    if (!/^01[0-9]-?[0-9]{3,4}-?[0-9]{4}$/.test(a.p_phone)) no('휴대폰 번호를 확인해 주세요.')
    if (a.p_store.trim().length < 2) no('편의점 지점명을 확인해 주세요.')
    const p = db.posts.find(p => p.slots.some(s => s.id === a.p_slot))
    if (!p || p.status !== 'open') no('모집이 끝난 분철이에요.')
    if (p.seller === db.me) no('내가 올린 분철에는 참여할 수 없어요.')
    const s = p.slots.find(s => s.id === a.p_slot)
    if (s.status !== 'open') no('방금 다른 분이 먼저 참여했어요. 다른 멤버를 골라주세요.')
    s.status = 'reserved'
    db.joins.push({ id: uid(), post_id: p.id, slot_id: s.id, buyer: db.me, status: 'active', recipient: a.p_recipient.trim(), phone: a.p_phone, store: a.p_store.trim(), request: a.p_request, created_at: now() })
    say(p.id, `${nick(db.me)}님이 ${s.name} 자리로 들어왔어요`); return p.id
  },
  rooms: () => db.posts.filter(p => member(p.id)).map(p => { const ms = db.messages.filter(m => m.post_id === p.id), m = ms.at(-1)
    return { id: p.id, title: p.title, photo: p.photos[0], status: p.status, seller_nick: nick(p.seller), is_seller: p.seller === db.me, joined: db.joins.filter(j => j.post_id === p.id && j.status === 'active').length, total: p.slots.length,
      last: m.kind === 'photo' ? '사진을 보냈어요' : m.body, last_at: m.at, unread: ms.filter(x => x.sender !== db.me && x.id > (db.reads[db.me + p.id] || 0)).length } }).sort((a, b) => b.last_at.localeCompare(a.last_at)),
  room_get: ({ p_post }) => { inside(p_post); const p = P(p_post), ms = db.messages.filter(m => m.post_id === p_post); db.reads[db.me + p_post] = ms.at(-1).id
    return { ...view(p), is_seller: p.seller === db.me, account: { bank: p.bank, no: p.account_no, holder: p.account_holder },
      joins: db.joins.filter(j => j.post_id === p_post && j.status !== 'cancelled' && !j.has_left).map(j => { const s = slotOf(j), { recipient, phone, store, request, tracking, ...pub } = j
        return { ...pub, nick: nick(j.buyer), slot: s.name, price: s.price, ...([j.buyer, p.seller].includes(db.me) ? { recipient, phone, store, request, tracking } : {}) } }),
      messages: ms.map(m => ({ ...m, nick: nick(m.sender) })) } },
  message_send: ({ p_post, p_kind, p_body }) => { inside(p_post); db.messages.push({ id: db.seq++, post_id: p_post, sender: db.me, kind: p_kind, body: p_body.trim(), at: now() }) },
  pay_report: ({ p_join }) => { const j = lock(p_join, 'buyer'); if (j.reported_at || j.paid_at) return; j.reported_at = now(); say(j.post_id, `${nick(j.buyer)}님이 ${slotOf(j).name} 입금을 알렸어요`) },
  pay_confirm: ({ p_join }) => { const j = lock(p_join, 'seller'); if (j.paid_at) return; j.paid_at = now(); slotOf(j).status = 'closed'; say(j.post_id, `${nick(j.buyer)}님의 ${slotOf(j).name} 입금이 확인됐어요`) },
  set_tracking: ({ p_join, p_tracking }) => { const j = lock(p_join, 'seller'); if (!j.paid_at) no('입금을 먼저 확인해 주세요.'); if (!/^[0-9-]{8,20}$/.test(p_tracking)) no('운송장 번호를 확인해 주세요.'); j.tracking = p_tracking; j.shipped_at ||= now(); say(j.post_id, `${nick(j.buyer)}님에게 운송장 번호가 등록됐어요`) },
  receive: ({ p_join }) => { const j = lock(p_join, 'buyer'); if (!j.shipped_at) no('아직 발송 전이에요.'); if (j.received_at) return; j.received_at = now(); say(j.post_id, `${nick(j.buyer)}님이 배송을 받았어요`) },
  join_cancel: ({ p_join }) => {
    const mine = db.joins.find(j => j.id === p_join)?.buyer === db.me, j = lock(p_join, mine ? 'buyer' : 'seller')
    if (mine && (j.reported_at || j.paid_at)) no('입금을 알린 뒤에는 직접 취소할 수 없어요. 총대에게 취소와 환불을 요청해 주세요.')
    if (j.shipped_at) no('이미 발송한 참여는 취소할 수 없어요.')
    j.status = j.reported_at || j.paid_at ? 'voided' : 'cancelled'; wipe(j); slotOf(j).status = 'open'; say(j.post_id, `${nick(j.buyer)}님의 ${slotOf(j).name} 참여가 취소됐어요`)
  },
  post_finish: ({ p_post, p_status }) => {
    const p = P(p_post), act = db.joins.filter(j => j.post_id === p_post && j.status === 'active')
    if (p.seller !== db.me) no('권한이 없어요.'); if (p.status !== 'open') no('이미 끝난 거래예요.')
    if (p_status === 'done') {
      if (!act.length) no('참여자가 없어 완료할 수 없어요. 모집을 접으려면 거래 취소를 눌러주세요.')
      if (act.some(j => !j.shipped_at)) no('모든 참여자의 운송장을 등록한 뒤 완료할 수 있어요.')
      say(p_post, '거래가 완료됐어요')
    } else {
      if (act.some(j => j.shipped_at)) no('이미 발송한 참여가 있어 거래를 취소할 수 없어요.')
      act.forEach(j => { j.status = 'voided'; wipe(j) }); say(p_post, '총대가 거래를 취소했어요. 입금한 분은 이 방에서 환불을 확인해 주세요')
    }
    p.slots.forEach(s => { s.status = 'closed' }); p.status = p_status
  },
  room_leave: ({ p_post }) => {
    const p = P(p_post), js = db.joins.filter(j => j.post_id === p_post && j.buyer === db.me)
    if (p.seller === db.me) no('총대는 채팅방을 나갈 수 없어요.')
    if (p.status === 'open' && js.some(j => j.status === 'active')) no('진행 중인 참여가 있어요. 참여를 먼저 취소해 주세요.')
    js.forEach(j => { j.has_left = true }); say(p_post, nick(db.me) + '님이 나갔어요')
  },
}
export async function rpc(name, args = {}) {
  const r = fn[name](JSON.parse(JSON.stringify(args)))
  save()
  return r === undefined ? null : JSON.parse(JSON.stringify(r))
}
export async function signIn(id) { const u = db.users.find(u => u.handle === id); u ? switchUser(u.id) : no('테스트 계정이 없어요. 회원가입을 해보세요.') }
export async function signUp({ id, nickname, invite }) {
  if (invite.toUpperCase() !== 'DIVVY') no('초대코드가 맞지 않아요. 테스트용 코드는 DIVVY예요.')
  if (db.users.some(u => u.handle === id)) no('이미 사용 중인 아이디예요.')
  if (db.users.some(u => u.nickname === nickname)) no('이미 사용 중인 닉네임이에요.')
  const u = { id: uid(), handle: id, nickname, bias: [] }; db.users.push(u); switchUser(u.id)
}
export async function upload(_, __, file) {
  const img = await createImageBitmap(file).catch(() => no('열 수 없는 사진이에요. JPG나 PNG로 올려주세요.'))
  const k = Math.min(1, 700 / Math.max(img.width, img.height)), c = document.createElement('canvas')
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', .75)
}
export const photoUrl = p => p
export const chatPhotoUrl = async p => p
