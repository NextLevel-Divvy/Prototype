// 그룹과 멤버 목록. 활동 변동이 있으면 여기만 고치면 됩니다.
// alias는 게시글 제목에서 그룹을 자동으로 알아볼 때 씁니다.
export const GROUPS = [
  { name: 'BOYNEXTDOOR', short: 'BND', color: '#c4006a', alias: ['보넥도', '보이넥스트도어', 'bnd'], members: ['성호', '리우', '명재현', '태산', '이한', '운학'] },
  { name: 'NCT', short: 'NCT', color: '#7fb800', alias: ['엔시티', '엔씨티'], members: [] },
  { name: 'BTS', short: 'BTS', color: '#3a3a3c', alias: ['방탄', '방탄소년단'], members: ['RM', '진', '슈가', '제이홉', '지민', '뷔', '정국'] },
  { name: '스트레이키즈', short: 'SKZ', color: '#8b1a1a', alias: ['스키즈', '스트레이 키즈', 'stray kids', 'straykids'], members: ['방찬', '리노', '창빈', '현진', '한', '필릭스', '승민', '아이엔'] },
  { name: '더보이즈', short: 'TBZ', color: '#1f3b4d', alias: ['덥즈', 'the boyz', 'theboyz'], members: ['상연', '제이콥', '영훈', '현재', '주연', '케빈', '뉴', '큐', '선우', '에릭'] },
  { name: '세븐틴', short: 'SVT', color: '#8a7bc8', alias: ['svt', 'seventeen'], members: ['에스쿱스', '정한', '조슈아', '준', '호시', '원우', '우지', '디에잇', '민규', '도겸', '승관', '버논', '디노'] },
  { name: 'SF9', short: 'SF9', color: '#c94c4c', alias: ['에스에프나인'], members: ['영빈', '인성', '재윤', '다원', '주호', '유태양', '휘영', '찬희'] },
  { name: '스테이씨', short: 'STC', color: '#3d7fc4', alias: ['stayc'], members: ['수민', '시은', '아이사', '세은', '윤', '재이'] },
  { name: '펜타곤', short: 'PTG', color: '#34495e', alias: ['pentagon'], members: ['진호', '후이', '홍석', '신원', '여원', '옌안', '유토', '키노', '우석'] },
  { name: 'TXT', short: 'TXT', color: '#4a90a4', alias: ['투바투', '투모로우바이투게더'], members: ['수빈', '연준', '범규', '태현', '휴닝카이'] },
  { name: '몬스타엑스', short: 'MX', color: '#5b3a6b', alias: ['몬엑', 'monsta x'], members: ['셔누', '민혁', '기현', '형원', '주헌', '아이엠'] },
  { name: 'EXO', short: 'EXO', color: '#4d4d52', alias: ['엑소'], members: ['시우민', '수호', '레이', '백현', '첸', '찬열', '디오', '카이', '세훈'] },
  { name: 'LE SSERAFIM', short: 'LSF', color: '#2a5caa', alias: ['르세라핌', '르세라', 'lesserafim'], members: ['사쿠라', '김채원', '허윤진', '카즈하', '홍은채'] },
  { name: '아이브', short: 'IVE', color: '#b0306a', alias: ['ive'], members: ['안유진', '가을', '레이', '장원영', '리즈', '이서'] },
]
export const findGroup = n => GROUPS.find(g => g.name === n)
export const matchGroup = (g, q) => [g.name, ...g.alias].some(a => a.toLowerCase().includes(q.trim().toLowerCase()))
export const detectGroup = title => {
  const t = title.toLowerCase()
  return GROUPS.find(g => [g.name, ...g.alias].some(a => {
    a = a.toLowerCase()
    // 짧은 영문 약칭은 단어 단위로만 맞춥니다 (예: "ive"가 "live"에 걸리지 않게)
    return /^[a-z0-9 ]+$/.test(a) ? new RegExp(`(^|[^a-z0-9])${a}([^a-z0-9]|$)`).test(t) : t.includes(a)
  }))
}
