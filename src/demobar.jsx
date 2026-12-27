import { useEffect, useState } from 'react'
import { sb, switchUser, resetDemo, demoUsers } from './demo'
// 테스트 버전에서만 보이는 막대: 역할을 바꿔가며 양쪽 화면을 확인합니다.
export default function DemoBar() {
  const [, tick] = useState(0)
  useEffect(() => { document.body.classList.add('demo'); const { data } = sb.auth.onAuthStateChange(() => tick(n => n + 1)); return () => data.subscription.unsubscribe() }, [])
  const { me, users } = demoUsers()
  return <div className="demobar"><b>테스트용</b><select aria-label="누구로 볼까요" value={me || ''} onChange={e => switchUser(e.target.value)}>
    <option value="" disabled>로그아웃됨</option>{users.map(u => <option key={u.id} value={u.id}>{u.nickname}{{ u1: ' (총대)', u2: ' (참여자)' }[u.id] || ''}</option>)}</select>
    <button onClick={resetDemo}>처음부터</button><small>이 브라우저에만 저장돼요. 실제 개인정보는 넣지 마세요. 가입 코드 DIVVY</small></div>
}
