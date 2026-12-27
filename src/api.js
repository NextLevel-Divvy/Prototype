import { createClient } from '@supabase/supabase-js'

export const demo = false
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_KEY
export const configured = /^https?:\/\//.test(url || '') && !!key
export const sb = configured ? createClient(url, key) : null

const friendly = e => {
  if (e?.code === 'P0001') return e.message
  if (/fetch|network/i.test(e?.message || '')) return '인터넷 연결을 확인하고 다시 시도해 주세요.'
  return '잠시 문제가 생겼어요. 다시 시도해 주세요.'
}

export async function rpc(name, args) {
  const { data, error } = await sb.rpc(name, args)
  if (error) { console.error(name, error); throw new Error(friendly(error)) }
  return data
}

// 아이디 로그인: Supabase는 이메일이 필요해서 내부용 주소를 만들어 씁니다.
// 메일을 받을 수 없는 우리 프로젝트 주소라서 남이 비밀번호 재설정 메일을 가로챌 수 없습니다.
const toEmail = id => `${id}@${new URL(url).hostname}`

export async function signIn(id, password) {
  const { error } = await sb.auth.signInWithPassword({ email: toEmail(id), password })
  if (error) throw new Error(error.code === 'invalid_credentials' ? '아이디 또는 비밀번호가 맞지 않아요.' : error.status === 429 ? '시도가 너무 많아요. 잠시 후 다시 해주세요.' : friendly(error))
}

export async function signUp({ id, password, nickname, invite }) {
  await rpc('check_signup', { p_code: invite, p_handle: id, p_nickname: nickname })
  const { data, error } = await sb.auth.signUp({ email: toEmail(id), password, options: { data: { nickname, invite } } })
  if (error) {
    console.error(error)
    throw new Error(error.code === 'user_already_exists' ? '이미 사용 중인 아이디예요.' : error.code === 'weak_password' ? '비밀번호를 더 길고 복잡하게 만들어 주세요.' : error.status === 429 ? '가입 요청이 너무 많아요. 잠시 후 다시 해주세요.' : friendly(error))
  }
  if (!data.session) throw new Error('가입 설정이 덜 됐어요. 운영자에게 알려주세요. (이메일 확인 끄기)')
}

// 사진을 줄여서 올립니다. 다시 그리는 과정에서 촬영 위치 같은 숨은 정보도 사라집니다.
async function shrink(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error('열 수 없는 사진이에요. JPG나 PNG로 올려주세요.') })
  const k = Math.min(1, 1400 / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  const x = c.getContext('2d')
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height)
  return new Promise(r => c.toBlob(r, 'image/jpeg', 0.82))
}

export async function upload(bucket, folder, file) {
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`
  const { error } = await sb.storage.from(bucket).upload(path, await shrink(file), { contentType: 'image/jpeg' })
  if (error) { console.error(error); throw new Error('사진을 올리지 못했어요. 다시 시도해 주세요.') }
  return path
}

export const photoUrl = path => sb.storage.from('photos').getPublicUrl(path).data.publicUrl

const signed = new Map()
export function chatPhotoUrl(path) {
  if (!signed.has(path)) signed.set(path, sb.storage.from('chat').createSignedUrl(path, 21600).then(r => {
    if (r.error) { signed.delete(path); return null }
    return r.data.signedUrl
  }))
  return signed.get(path)
}
