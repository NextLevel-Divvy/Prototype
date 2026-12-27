import { useState } from 'react'
import { Search, Check } from 'lucide-react'
import { GROUPS, findGroup, matchGroup } from './groups'
import { signIn, signUp, rpc, sb } from './api'
import { Action, Avatar, Face, Top, go } from './ui'

export function Auth() {
  const [join, setJoin] = useState(false)
  const [f, set] = useState({ id: '', password: '', again: '', nickname: '', invite: '', age: false })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const on = k => e => set({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const submit = async e => {
    e.preventDefault(); setErr('')
    const id = f.id.trim().toLowerCase()
    if (join) {
      if (!/^[a-z0-9_]{4,20}$/.test(id)) return setErr('아이디는 영문 소문자, 숫자, _ 로 4~20자예요.')
      if (f.password.length < 8) return setErr('비밀번호는 8자 이상이에요.')
      if (f.password !== f.again) return setErr('비밀번호가 서로 달라요.')
      if (f.nickname.trim().length < 2) return setErr('닉네임은 2자 이상이에요.')
      if (!f.age) return setErr('만 14세 이상만 가입할 수 있어요.')
    }
    setBusy(true)
    try { join ? await signUp({ id, password: f.password, nickname: f.nickname.trim(), invite: f.invite.trim() }) : await signIn(id, f.password) }
    catch (x) { setErr(x.message); setBusy(false) }
  }
  return <main className="auth"><img src={import.meta.env.BASE_URL + 'logo.png'} alt="Divvy" />
    <form onSubmit={submit}>
      <label>아이디<input value={f.id} onChange={on('id')} autoComplete="username" autoCapitalize="none" spellCheck="false" required placeholder="영문 소문자, 숫자 4~20자" /></label>
      <label>비밀번호<input type="password" value={f.password} onChange={on('password')} autoComplete={join ? 'new-password' : 'current-password'} required placeholder="8자 이상" /></label>
      {join && <>
        <label>비밀번호 확인<input type="password" value={f.again} onChange={on('again')} autoComplete="new-password" required placeholder="한 번 더 입력해 주세요." /></label>
        <label>닉네임<input value={f.nickname} onChange={on('nickname')} maxLength={12} required placeholder="다른 사람에게 보이는 이름" /></label>
        <label>초대코드<input value={f.invite} onChange={on('invite')} autoCapitalize="characters" required placeholder="초대한 사람에게 받은 코드" /></label>
        <label className="check"><input type="checkbox" checked={f.age} onChange={on('age')} />만 14세 이상이에요.</label></>}
      {err && <p className="error" role="alert">{err}</p>}
      <button className="primary" disabled={busy}>{busy ? '처리 중…' : join ? '가입하기' : '로그인'}</button>
    </form>
    <button className="text" onClick={() => { setJoin(!join); setErr('') }}>{join ? '이미 계정이 있어요' : '처음이신가요? 회원가입'}</button>
  </main>
}

const Steps = ({ n }) => <ol className="steps">{['최애 그룹 선택', '내 최애 선택', '선택 완료'].map((t, i) =>
  <li key={t} aria-current={n === i + 1 ? 'step' : undefined}><b>{i + 1}</b>{t}</li>)}</ol>

export const GroupDot = ({ name, size = 82 }) => { const g = findGroup(name); return <span className="dot" style={{ width: size, height: size, background: g?.color || '#64646a', fontSize: size * .27 }}>{g?.short || name.slice(0, 3)}</span> }

export function Onboarding({ me, reloadMe, next }) {
  const [step, setStep] = useState(1)
  const [q, setQ] = useState('')
  const [bias, setBias] = useState(me.bias)
  const first = !me.bias.length
  const toggle = g => setBias(b => b.some(x => x.group === g) ? b.filter(x => x.group !== g) : [...b, { group: g, members: [] }])
  const pick = (g, m) => setBias(b => b.map(x => x.group !== g ? x : { ...x, members: x.members.includes(m) ? x.members.filter(y => y !== m) : [...x.members, m] }))
  const names = bias.map(b => [b.group, ...b.members].join(' ')).join(', ')
  return <main className="onboard"><Steps n={step} />
    {step === 1 && <><h1>최애 그룹을 선택해 주세요</h1>
      <label className="search"><Search size={17} /><input type="search" aria-label="그룹 검색" placeholder="그룹 검색" value={q} onChange={e => setQ(e.target.value)} /></label>
      <div className="groups">{GROUPS.filter(g => matchGroup(g, q)).map(g => { const on = bias.some(b => b.group === g.name)
        return <button key={g.name} aria-pressed={on} onClick={() => toggle(g.name)}><GroupDot name={g.name} />{g.name}</button> })}</div></>}
    {step === 2 && <><h1>최애 멤버를 선택해 주세요</h1>{bias.map(b => { const ms = findGroup(b.group)?.members || []
      return <section key={b.group}><h2>{b.group}</h2>
        {ms.length ? <div className="members">{ms.map(m => <button key={m} aria-pressed={b.members.includes(m)} onClick={() => pick(b.group, m)}><Face name={m} size={64} />{m}</button>)}</div>
          : <p className="muted">멤버 목록이 없는 그룹이라 그룹 전체 분철을 보여드려요.</p>}</section> })}</>}
    {step === 3 && <div className="done"><span className="tick"><Check size={34} strokeWidth={3} /></span><h1>선택 완료!</h1><p>이제 {names} 관련<br />분철 게시물을 확인할 수 있어요</p></div>}
    <footer className="bar">
      {step === 3 ? <Action run={async () => { await rpc('set_bias', { p_bias: bias }); go(next); await reloadMe() }}>{first ? '시작하기' : '저장하기'}</Action>
        : <><button className="gray" disabled={step === 1 && first} onClick={() => step === 1 ? go('') : setStep(step - 1)}>이전</button>
          <button className="primary" disabled={!bias.length} onClick={() => { setStep(step + 1); scrollTo(0, 0) }}>다음</button></>}
    </footer></main>
}

export function MyPage({ me }) {
  return <><Top title="마이페이지" /><div className="stack">
    <section className="card person"><Avatar size={52} /><div><b>{me.nickname}</b><small>@{me.handle}</small></div></section>
    <nav className="card links"><a href="#chats">참여 중인 분철</a><a href="#saved">북마크한 분철</a><a href="#bias">최애 편집</a></nav>
    <Action className="line" run={async () => { await sb.auth.signOut(); go('') }}>로그아웃</Action>
    <p className="muted">비밀번호를 잊었거나 탈퇴하고 싶다면 초대해 준 운영자에게 알려주세요.</p></div></>
}
