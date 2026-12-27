import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Home as HomeI, MessageSquare, UsersRound, UserRound } from 'lucide-react'
import { sb, configured, rpc } from './api'
import DemoBar from './demobar'
import { Toaster, Pending, Top } from './ui'
import { Auth, Onboarding, MyPage } from './account'
import { Feed, Detail, JoinForm, Write } from './posts'
import { Rooms, Room } from './chat'
import './style.css'

const LOGO = import.meta.env.BASE_URL + 'logo.png'
const useHash = () => {
  const [h, set] = useState(location.hash.slice(1))
  useEffect(() => { const f = () => { set(location.hash.slice(1)); scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return h
}

const TABS = [['', '홈', HomeI], ['chats', '채팅', MessageSquare], ['community', '커뮤니티', UsersRound], ['my', '마이페이지', UserRound]]
const Tabs = ({ at }) => <nav className="tabs">{TABS.map(([k, t, I]) =>
  <a key={k} href={'#' + k} aria-current={at === k ? 'page' : undefined}><I size={24} />{t}</a>)}</nav>

function App() {
  const hash = useHash()
  const [session, setSession] = useState()
  const [me, setMe] = useState(null)
  const [error, setError] = useState('')
  const uid = session?.user.id

  useEffect(() => {
    const { data } = sb.auth.onAuthStateChange((_, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  const loadMe = async () => {
    setError('')
    try { const m = await rpc('me'); m ? setMe(m) : await sb.auth.signOut() } catch (e) { setError(e.message) }
  }
  useEffect(() => { setMe(null); if (uid) loadMe() }, [uid])

  if (session === undefined) return <div className="splash"><img src={LOGO} alt="Divvy" /></div>
  if (!session) return <Auth />
  if (!me) return error ? <Pending error={error} reload={loadMe} /> : <div className="splash"><img src={LOGO} alt="Divvy" /></div>

  const [page = '', id = '', sub = ''] = hash.split('/')
  const props = { me, reloadMe: loadMe, key: hash }
  // 처음 가입한 사람은 최애부터 고릅니다. 공유 링크로 들어왔다면 끝난 뒤 그 글로 갑니다.
  if (!me.bias.length && page !== 'my') return <Onboarding {...props} key="first" next={hash} />
  if (page === 'bias') return <Onboarding {...props} next="" />
  if (page === 'post') return <Detail {...props} id={id} />
  if (page === 'join') return <JoinForm {...props} id={id} slot={sub} />
  if (page === 'write') return <Write {...props} />
  if (page === 'room') return <Room {...props} key={id} id={id} menu={sub === 'menu'} />
  return <div className="tabbed">
    {page === 'chats' ? <Rooms /> : page === 'my' ? <MyPage {...props} />
      : page === 'community' ? <><Top title="커뮤니티" /><div className="empty"><p>커뮤니티는 준비 중이에요.</p><a className="line" href="#">분철 보러 가기</a></div></>
        : <Feed {...props} saved={page === 'saved'} />}
    <Tabs at={page === 'saved' ? '' : page} />
  </div>
}

createRoot(document.getElementById('root')).render(<StrictMode>
  {DemoBar && <DemoBar />}
  {configured ? <App /> : <div className="empty"><img src={LOGO} alt="Divvy" width="180" /><p>서버 연결 정보가 아직 없어요. README의 3단계(환경 변수)를 확인해 주세요.</p></div>}
  <Toaster />
</StrictMode>)
