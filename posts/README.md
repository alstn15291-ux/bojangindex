# 실전 정보 게시판 운영 메모

`/posts/`는 쇼츠·릴스·블로그에서 다룬 주제를 글로 남기는 게시판입니다. 목록은 `posts.json`을 읽어 그리므로, 새 글은 아래 순서로 추가하면 됩니다.

## 글 하나 추가하는 순서

1. `posts/<slug>/index.html`을 만듭니다. 기존 글(`claim-3-checks`, `care-365`, `similar-cancer-20`) 중 하나를 복사해 제목·본문·메타태그를 바꾸는 방식이 가장 빠릅니다.
   - head: GA4 `G-G8C19XDFYB` 스니펫, canonical, OG/Twitter 메타태그, JSON-LD
   - 본문: `article-head` → `article-body` → `post-cta` → `article-next`
   - 하단 `카카오톡 상담하기` 버튼 문구는 `채널로 이동 · 무료 보장 확인`으로 통일
2. `posts/posts.json`의 `posts` 배열 **맨 앞**에 항목을 추가합니다.
   ```json
   {"slug":"...","title":"...","category":"청구·실손","summary":"...","date":"YYYY-MM-DD","read":5,"tags":["..."]}
   ```
   `category`는 `categories`에 있는 값 중 하나여야 필터 탭과 맞습니다. 새 카테고리를 쓰려면 `categories` 배열에도 추가하고, `posts/index.html`의 탭 버튼(`data-category`)도 함께 추가하세요.
3. `sitemap.xml`에 새 글 URL을 추가합니다.
4. 홈페이지 `index.html`의 `#posts` 섹션 카드 3개 중 가장 오래된 글을 새 글로 바꿉니다.

## 지켜야 하는 것

- 보험사 실명 대신 `H사`로 표기합니다.
- 개인 신분(실명·소속·연락처)은 노출하지 않습니다. 상담은 카카오톡 채널(`https://pf.kakao.com/_vRCxmX`)로만 연결합니다.
- 보장·지급 여부는 단정하지 않고 "약관과 보험사 확인 기준"을 함께 적습니다.
- 사이트에서는 상담 접수나 개인 보험정보를 받지 않는다는 안내를 글 하단에 유지합니다.
