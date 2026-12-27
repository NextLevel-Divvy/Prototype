# Divvy

최애만 골라 함께 나누는 분철 웹앱. React(Vite) + Supabase + Vercel.

## 배포하기

### 1. GitHub에 코드 올리기
GitHub에서 **비공개(Private)** 저장소 `divvy`를 만들고 이 폴더의 파일을 모두 올립니다.
`package.json`이 저장소 맨 위에 보여야 합니다. (`uploading an existing file`로 끌어다 놓으면 됩니다.)

### 2. Supabase 만들기
1. [supabase.com](https://supabase.com)에 GitHub로 로그인하고 새 프로젝트를 만듭니다. 지역은 **Seoul**.
2. **SQL Editor**에 `supabase/setup.sql` 전체를 붙여넣고 한 번 실행합니다. 결과에 나온 **초대코드**를 적어둡니다.
3. **Authentication → Sign In / Providers → Email**에서 **Confirm email을 끄고** 저장합니다.
   아이디로 가입하는 방식이라 이 설정이 켜져 있으면 아무도 가입할 수 없습니다.
4. 프로젝트 URL(`https://….supabase.co`)과 **publishable** 키(`sb_publishable_…`)를 복사합니다.
   `secret` 또는 `service_role` 키는 절대 쓰지 마세요.

### 3. Vercel로 배포하기
1. [vercel.com](https://vercel.com)에 GitHub로 로그인하고 `divvy` 저장소를 Import 합니다.
2. **Environment Variables**에 두 개를 넣습니다.
   - `VITE_SUPABASE_URL` = 프로젝트 URL
   - `VITE_SUPABASE_KEY` = publishable 키
3. **Deploy**를 누르면 접속 링크가 나옵니다. 환경 변수를 나중에 바꾸면 다시 배포해야 반영됩니다.

### 4. 지인을 부르기 전에
계정 두 개로 글쓰기 → 참여 → 채팅 → 입금 확인 → 운송장 → 수령까지 한 번 해보세요.
가입, 사진 올리기, 채팅이 바로 뜨는지를 꼭 확인하세요.

## 운영

Supabase의 SQL Editor에서 실행합니다.

```sql
-- 초대코드 보기 / 바꾸기
select value from app_config where key = 'invite_code';
update app_config set value = 'NEWCODE' where key = 'invite_code';  -- 영문은 대문자로

-- 비밀번호를 잊은 사람에게 임시 비밀번호 주기 (본인인지 먼저 확인)
update auth.users set encrypted_password = extensions.crypt('임시비밀번호', extensions.gen_salt('bf'))
where id = (select id from profiles where handle = '아이디');

-- 끝난 지 30일 지난 배송 정보 바로 지우기 (누군가 채팅 목록을 열 때도 자동 실행)
update joins j set recipient = null, phone = null, store = null, request = null
from posts p where p.id = j.post_id and p.closed_at < now() - interval '30 days';
```

운영자는 Supabase 화면에서 모든 배송 정보와 계좌, 대화를 볼 수 있습니다. 관리자 계정에 2단계 인증을 켜고 공유하지 마세요.

## 로컬 실행

`.env.example`을 `.env.local`로 복사해 값을 채운 뒤 `npm install`, `npm run dev`.

## 구조

- `supabase/setup.sql`: 테이블, 권한, 거래 규칙 전부. 선착순과 개인정보 보호는 여기서 보장합니다.
- `src/groups.js`: 그룹과 멤버 목록
- `src/account.jsx`: 로그인, 최애 선택, 마이페이지
- `src/posts.jsx`: 홈, 상세, 참여, 글쓰기
- `src/chat.jsx`: 채팅 목록, 단톡방, 거래 메뉴
