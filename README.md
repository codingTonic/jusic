# 종목 건강진단

재무제표, 밸류에이션, 현금흐름, 재무 안정성 지표를 바탕으로 종목의 투자 매력도와 위험 신호를 분리해서 보여주는 Next.js App Router 기반 웹앱입니다.

특정 종목의 매수, 매도, 보유 판단을 생성하지 않으며 모든 기본 판정은 규칙 기반 점수로 계산합니다. Gemini AI 분석과 방향성 판단은 선택 기능이며, 제공된 지표와 규칙 기반 결과를 설명하는 정보 제공용 보고서만 생성하도록 구성되어 있습니다.

## 실행 방법

```bash
npm install
npm run dev
```

로컬 실행 후 `http://localhost:3000`에서 확인할 수 있습니다.

## 환경 변수

프로젝트 루트에 `.env.local`을 만들고 필요한 값을 설정합니다. `.env.local.example`을 참고하면 됩니다.

```bash
# mock, yahoo, opendart, tossinvest
STOCK_DATA_PROVIDER=mock

# 선택 사항: AI 심층 분석 보고서와 방향성 판단 활성화
GEMINI_API_KEY=your_gemini_api_key_here

# 선택 사항: 국내 종목 OpenDART 사업보고서 재무제표 보강
OPEN_DART_API_KEY=your_open_dart_api_key_here

# 선택 사항: 토스증권 Open API 현재가/종목정보 보강
TOSS_INVEST_CLIENT_ID=your_toss_invest_client_id_here
TOSS_INVEST_CLIENT_SECRET=your_toss_invest_client_secret_here
# 선택 사항: 숫자 accountSeq만 입력. 비워두면 첫 번째 토스증권 계좌 사용
# TOSS_INVEST_ACCOUNT_SEQ=123456789
```

### STOCK_DATA_PROVIDER

- `mock`: 내장 예시 데이터를 사용합니다. 네트워크 없이 안정적으로 실행됩니다.
- `yahoo`: `yahoo-finance2`를 통해 Yahoo Finance 데이터를 조회합니다. 별도 Yahoo API key는 필요하지 않지만, 서버 실행 환경에서 외부 네트워크 접근이 가능해야 합니다.
- `opendart`: Yahoo Finance 시세와 검색을 유지하면서 국내 종목 재무제표를 OpenDART 사업보고서 데이터로 보강합니다. `OPEN_DART_API_KEY`가 없거나 OpenDART 호출에 실패하면 Yahoo 데이터로 폴백합니다.
- `tossinvest`: Yahoo Finance 재무 데이터와 검색을 유지하면서 토스증권 Open API의 국내/미국 현재가와 종목 기본정보를 보강합니다. `TOSS_INVEST_CLIENT_ID`와 `TOSS_INVEST_CLIENT_SECRET`이 없거나 토스증권 호출에 실패하면 Yahoo 데이터로 폴백합니다.

### GEMINI_API_KEY

`GEMINI_API_KEY`가 있으면 종목 상세 화면에서 `/api/stocks/[ticker]/analysis`를 통해 Gemini 기반 AI 분석 보고서를 불러오고, `/api/stocks/[ticker]/price-scenario`를 통해 12개월 가정 기반 상방·중립·하방 가능성과 참고 가격 범위를 생성합니다. 키가 없거나 API 호출이 실패하면 규칙 기반 설명만 표시됩니다.

### OPEN_DART_API_KEY

`STOCK_DATA_PROVIDER=opendart`와 함께 설정하면 국내 종목의 6자리 종목코드를 OpenDART 고유번호로 매핑한 뒤, 최근 사업보고서 전체 재무제표를 조회해 매출, 영업이익, 순이익, 자산, 부채, 자본, 영업현금흐름, FCF 추정값을 보강합니다. OpenDART는 연결 재무제표(`CFS`)를 우선 사용하고, 없으면 별도 재무제표(`OFS`)로 폴백합니다.

### TOSS_INVEST_CLIENT_ID / TOSS_INVEST_CLIENT_SECRET

`STOCK_DATA_PROVIDER=tossinvest`와 함께 설정하면 서버가 토스증권 Open API의 `POST /oauth2/token`으로 OAuth 2.0 Client Credentials 토큰을 발급받고, `GET /api/v1/prices`, `GET /api/v1/stocks`를 호출해 현재가와 종목 기본정보를 보강합니다. 토스증권 토큰은 client당 유효 토큰이 1개이므로 서버 메모리에서 만료 직전까지 재사용합니다.

`TOSS_INVEST_ACCOUNT_SEQ`는 계좌, 보유주식, 주문 API를 호출할 때 필요한 `X-Tossinvest-Account` 헤더 값입니다. 숫자 `accountSeq`만 입력해야 하며, 계좌명이나 한글 placeholder를 넣으면 안 됩니다. 값을 비워두면 계좌 목록 API의 첫 번째 계좌를 사용합니다. 현재 앱 provider는 안전하게 읽기 전용 시세/종목정보만 사용하며, 실제 주문 API는 연결하지 않습니다.

## 주요 기능

- `/` 티커 검색, 관심 종목 목록, 빠른 종목 탐색 섹션
- `/stocks/[ticker]` 종목별 재무지표 진단 상세 화면
- `/portfolio` 목적별 포트폴리오와 보유 종목, 수량, 평균 매수가, 통화, 메모 등록 화면
- 관심 종목 추가/제외 기능
- 브라우저 로컬 저장소 기반 다중 포트폴리오 생성, 이름 변경, 삭제와 보유 종목 등록, 수정, 삭제 기능
- 보유 종목 현재가를 연결한 통화별 평가금액, 손익, 수익률, 종목별 비중, 섹터별 비중, 통화 노출 요약
- 평가금액 비중과 보유 손익률을 통화별로 보여주는 포트폴리오 히트맵
- S&P500 전체 universe와 시세를 서버에서 캐싱해 보여주는 섹터별 시장 히트맵
- 단일 종목 비중, 손실률, 위험도, 위험 신호, 통화 불일치, ETF 중복 노출을 확인하는 조건부 알림
- USD/KRW 현재 환율과 평균 매수 환율을 이용한 원화 평가금액, 주가 손익, 환율 손익 분리 계산
- 목표 비중, 신규 현금 투입액, 현재 평가금액을 기준으로 매수·매도 금액을 계산하는 포트폴리오 리밸런싱 시뮬레이터
- 보유 종목별 건강진단 판정, 위험도, 위험 신호 표시와 위험도 높은 보유 종목 TOP 3
- 포트폴리오 보유 종목 CSV 내보내기와 CSV 불러오기
- 보유 종목별 “다음에 확인할 지표”를 모아 우선순위순으로 보여주는 포트폴리오 확인 체크리스트
- ETF와 펀드는 포트폴리오 평가금액과 비중에는 포함하되, 개별 기업 재무제표 기반 건강진단과 체크리스트에서는 제외
- ETF 상세 화면에서 운용보수, 순자산, 스프레드, NAV 괴리, 상위 보유 종목, 섹터 비중, 자산 배분을 별도 분석 모드로 표시
- 포트폴리오 ETF 카드에서 상위 구성 종목, ETF 내 비중, 포트폴리오 기준 간접 노출 비중, 직접 보유 중복 여부 표시
- 미국 대표주, 국내 대표주, 기술·AI 카테고리별 빠른 종목 탐색
- 투자 매력도, 위험도, 수익성, 성장성, 밸류에이션, 현금흐름, 재무 안정성 점수 카드
- 점수 구성 항목, 위험도 조정 조건, 주요 지표별 영향도를 풀어 보여주는 점수 분해 설명
- 섹터와 산업군에 따라 Trailing PER, Forward PER, PBR, PSR, FCF 등 우선 확인 지표를 다르게 안내하는 업종별 가치평가 기준
- 동종업계 비교군의 Trailing PER, Forward PER 보완값, PSR, FCF Yield, 매출 성장률 중앙값을 활용한 밸류에이션 점수 보정
- 현재 점수 산식과 비교군의 최근 가격 성과를 비교하는 점수 산식 간이 검증
- 핵심 지표 채움률, 시계열 범위, provider 성격, 예상치 포함 여부를 확인하는 데이터 신뢰도 점검
- 판정이 흔들릴 수 있는 지표를 우선순위, 현재 값, 다시 볼 조건으로 정리하는 모니터링 체크리스트
- 핵심 지표 테이블과 5년 재무/주가 추세 차트
- Gemini API 기반 선택형 AI 심층 분석 보고서와 방향성 판단
- AI 방향성 판단의 상방·중립·하방 확률과 판단 근거 기여도 시각화
- 티커 없음, 데이터 없음, null 지표 표시 처리

## API

- `GET /api/stocks`: 종목 요약 목록과 현재 provider 메타데이터를 반환합니다.
- `GET /api/stocks/[ticker]`: 종목 원본 데이터, scoring 결과, provider 정보를 반환합니다.
- `GET /api/stocks/[ticker]/analysis`: Gemini AI 분석 결과를 반환합니다. `GEMINI_API_KEY`가 없거나 호출에 실패하면 `aiAnalysis`가 `null`일 수 있습니다.
- `GET /api/stocks/[ticker]/price-scenario`: Gemini AI 방향성 판단과 참고 가격 범위를 반환합니다. `GEMINI_API_KEY`가 없거나 호출에 실패하면 `aiPriceScenario`가 `null`일 수 있습니다.
- `GET /api/exchange-rate/usd-krw`: Yahoo Finance의 `KRW=X` 심볼을 통해 현재 USD/KRW 환율을 반환합니다. 실패하면 화면에서 직접 환율을 입력할 수 있습니다.
- `GET /api/market/sp500-heatmap`: S&P500 구성 종목 universe, Yahoo Finance 시세, 섹터별 그룹을 결합해 시장 히트맵 데이터를 반환합니다. Universe는 서버 메모리에서 하루 단위로, 시세 결과는 5분 단위로 캐싱합니다.
- `GET /api/toss-invest/holdings`: 토스증권 Open API 계좌의 보유 종목을 포트폴리오에 불러올 수 있는 형태로 정규화해 반환합니다. `TOSS_INVEST_ACCOUNT_SEQ`가 없으면 계좌 목록의 첫 번째 계좌를 사용합니다.

## Data Provider 구조

데이터 접근은 `StockDataProvider` 인터페이스로 분리되어 있습니다. 페이지와 API는 provider를 직접 고정하지 않고 `src/lib/stockService.ts`를 통해 정규화된 `StockData`를 받습니다.

주요 파일:

- `src/data/providers/types.ts`: provider 인터페이스와 capability 타입
- `src/data/providers/index.ts`: provider registry와 환경변수 기반 선택 로직
- `src/data/providers/mockProvider.ts`: 내장 예시 데이터 provider
- `src/data/providers/yahooProvider.ts`: Yahoo Finance 기반 외부 데이터 provider
- `src/data/providers/openDartProvider.ts`: Yahoo Finance와 OpenDART를 결합한 국내 종목 재무제표 보강 provider
- `src/data/providers/tossInvestClient.ts`: 토스증권 OAuth2 토큰 발급, 토큰 캐시, 공통 REST client
- `src/data/providers/tossInvestProvider.ts`: Yahoo Finance와 토스증권 Open API를 결합한 현재가/종목정보 보강 provider
- `src/data/providers/plannedProviders.ts`: SEC EDGAR, KRX 예정 provider 메타데이터
- `src/lib/stockService.ts`: provider 데이터에 scoring 결과를 결합하는 service 계층

활성 provider는 `mock`, `yahoo`, `opendart`, `tossinvest`입니다. SEC EDGAR, KRX는 아직 구현 예정 provider입니다.

## 점수 산식

투자 매력도는 수익성 30%, 성장성 25%, 밸류에이션 25%, 현금흐름 10%, 재무 안정성 10% 가중치로 계산합니다.

- 수익성: ROE와 영업이익률
- 성장성: 매출 성장률 YoY와 EPS 성장률 YoY
- 밸류에이션: Trailing PER, Forward PER 보완값, PSR, FCF Yield
- 현금흐름: 영업현금흐름과 FCF 양수 여부
- 재무 안정성: 부채비율과 이자보상배율

상세 화면의 업종별 가치평가 기준은 현재 종목의 섹터와 산업군을 기준으로 어떤 지표를 우선 확인해야 하는지 안내합니다. PER는 최근 확정 이익 기준의 Trailing PER와 향후 예상 이익 기준의 Forward PER로 분리해 표시합니다. 점수 산식은 Trailing PER를 우선 사용하고, Trailing PER가 없을 때만 Forward PER를 보완값으로 사용합니다. 동종업계 비교군이 2개 이상 확보되면 밸류에이션 점수는 나머지 비교군의 PER 보완값, PSR, FCF Yield, 매출 성장률 중앙값과 비교해 제한적으로 보정됩니다. 비교군이 부족한 경우에는 전역 규칙 기반 점수만 사용합니다.

## 점수 산식 간이 검증

종목 상세 화면의 점수 산식 간이 검증은 현재 산식으로 현재 종목과 동종업계 비교군을 채점한 뒤, 최근 가격 성과와 점수가 같은 방향인지 확인합니다. 점수 구간별 평균 수익률, 승률, 평균 최대 낙폭, 점수-성과 상관관계를 표시합니다.

이 기능은 과거 시점의 재무제표와 당시 점수를 다시 계산하는 완전한 백테스트가 아닙니다. 현재 산식의 방향성이 최근 비교군 가격 흐름과 크게 어긋나는지 빠르게 점검하는 용도입니다.

위험도는 기본값 50에서 밸류에이션, 성장성, 현금흐름, 재무 안정성, PER 보완값, PSR, FCF, 부채비율, 사업 리스크를 가산하고 우수한 수익성, 안정성, 현금흐름은 차감합니다. 최종 점수는 0~100으로 제한합니다.

상세 화면의 점수 분해 설명은 최종 점수만 보여주지 않고, 수익성·성장성·밸류에이션·현금흐름·재무 안정성이 매력도에 몇 점씩 기여했는지 표시합니다. 위험도는 기본 50점에서 어떤 조건이 위험을 올리거나 낮췄는지 보여주며, 주요 지표 영향은 중립 기준 대비 ROE, 매출 성장률, PER 보완값, PSR, FCF Yield 등이 매력도 점수에 준 영향을 정리합니다.

판정 규칙:

- 투자 매력도 >= 75 and 위험도 <= 45: 우량 후보
- 투자 매력도 >= 60 and 위험도 <= 60: 관찰 후보
- 위험도 >= 75: 고위험
- 투자 매력도 < 45: 매력 낮음
- 그 외: 중립

## 관심 종목

관심 종목 목록은 브라우저 쿠키 `watchlist`에 저장됩니다. 첫 방문 시에는 비어 있으며, 검색 결과나 상세 화면의 버튼으로 관심 있는 종목을 추가하거나 제외할 수 있습니다.

## 시장 히트맵

메인 화면의 S&P500 전체 히트맵은 포트폴리오 보유 여부와 무관하게 미국 시장 전체 흐름을 보여줍니다. 구성 종목 universe는 공개 CSV 원천을 하루 단위로 캐싱하고, Yahoo Finance quote 결과는 5분 단위로 재사용합니다. 동시에 같은 요청이 들어오면 진행 중인 서버 요청을 공유해 중복 quote 호출을 줄입니다. Treemap의 박스 크기는 시가총액, 색상은 당일 등락률입니다.

## 포트폴리오 관리

`/portfolio`에서 목적별 포트폴리오를 여러 개 만들고, 각 포트폴리오에 보유 종목의 티커, 보유 수량, 평균 매수가, 매수 통화, 메모를 직접 입력해 등록할 수 있습니다. 토스증권 Open API 키가 있으면 현재 선택한 포트폴리오로 보유 종목을 불러와 기존 건강진단 상세 화면으로 바로 이동할 수 있습니다. 현재 단계의 포트폴리오 정보는 브라우저 `localStorage`의 `portfolio_workspace_v1` 키에 저장되며, 같은 브라우저에서 포트폴리오 이름 변경, 삭제, 보유 종목 수정과 삭제를 할 수 있습니다. 기존 `portfolio_holdings_v1` 단일 보유 목록 데이터가 있으면 첫 로딩 시 기본 포트폴리오로 자동 이관됩니다. 서버 계정과 동기화는 아직 포함되어 있지 않습니다.

저장 방식 카드에서 현재 선택한 포트폴리오의 보유 종목을 CSV로 내보내거나 CSV 파일을 불러올 수 있습니다. CSV 불러오기는 기존 목록을 덮어쓰지 않고 현재 선택한 포트폴리오 목록에 추가합니다. 지원 컬럼은 `ticker`, `quantity`, `averageBuyPrice`, `currency`, `averageFxRate`, `memo`입니다.

포트폴리오 요약은 현재 선택한 포트폴리오에 등록된 보유 종목의 현재가를 `/api/stocks/[ticker]`로 조회해 통화별 평가금액, 손익, 수익률, 종목별 비중, 섹터별 비중을 계산합니다. 기본 요약은 USD와 KRW를 분리해서 보여주고, 환율 반영 손익 패널에서 현재 USD/KRW 환율을 이용한 원화 평가금액을 따로 계산합니다.

포트폴리오 히트맵은 USD와 KRW를 분리해 표시합니다. 박스 크기는 같은 통화 안에서의 평가금액 비중이며, 색상은 매수 통화와 현재가 통화가 같은 종목의 보유 손익률을 기준으로 표시합니다. 통화가 달라 손익률을 직접 계산할 수 없는 종목은 중립 색상으로 표시합니다.

조건부 알림은 단일 종목 비중, 손실률, 건강진단 위험도, 위험 신호 수 기준을 사용자가 조정해 현재 포트폴리오에서 확인이 필요한 종목을 표시합니다. 추가로 매수 통화와 현재가 통화가 다른 종목, 평균 매수 환율이 없어 환율 손익 분리가 어려운 USD 종목, ETF 구성 종목과 직접 보유 종목이 겹치는 경우도 확인 알림으로 보여줍니다.

USD 보유 종목은 평균 매수 환율을 입력하면 원화 기준 손익을 주가 손익과 환율 손익으로 나눠 표시합니다. 평균 매수 환율이 없는 USD 종목은 현재 원화 평가금액에는 포함하지만, 주가 손익과 환율 손익 분해에서는 제외합니다.

리밸런싱 시뮬레이터는 USD와 KRW를 분리해 계산합니다. 기준 통화별 현재 평가금액에 신규 현금 투입액을 더한 뒤, 사용자가 입력한 목표 비중으로 목표 금액과 매수·매도 금액을 계산합니다. 목표 비중 합계가 100%보다 낮으면 남는 비중을 현금 또는 미배정 비중으로 표시하고, 100%를 초과하면 경고를 표시합니다. 단일 종목 목표 비중이 20%, 30%, 40%를 넘는 경우에는 집중도 점검 메시지를 보여줍니다. 세금, 수수료, 환율 변환, 실제 주문 수량 계산은 아직 반영하지 않습니다.

집중도·상관관계 리스크 패널은 현재 보유 비중 기준으로 단일 종목 집중, 상위 3종목 집중, 섹터 집중, 가격 히스토리 기반 상관관계를 통화별로 계산합니다. 단일 종목 20%·30%·40%, 상위 3종목 50%·65%·80%, 섹터 35%·50%·70% 구간을 기준으로 관찰, 주의, 높은 리스크 신호를 표시합니다. 상관관계는 최근 월간 가격 데이터가 6개 이상 겹치는 종목 조합만 계산하며, 0.75 이상인 조합은 같이 움직이는 조합으로 표시합니다.

각 보유 종목에는 기존 건강진단의 판정, 매력도, 위험도, 위험 신호 수를 함께 표시합니다. 포트폴리오 화면은 위험도 점수와 위험 신호 수를 기준으로 위험도 높은 보유 종목 TOP 3를 정렬해 보여주며, 위험 신호가 많은 종목은 카드에서 강조합니다.

포트폴리오 확인 체크리스트는 종목 상세 화면의 “다음에 확인할 지표”와 같은 규칙을 사용합니다. 보유 종목별 체크리스트를 합쳐 우선순위가 높은 항목부터 보여주고, 각 보유 종목 카드에는 상위 2개 다음 확인 지표를 함께 표시합니다.

ETF와 펀드는 여러 자산을 담은 상품이므로 현재의 개별 기업 건강진단 산식에는 넣지 않습니다. 포트폴리오 화면에서는 평가금액, 손익, 종목 비중, 섹터 비중 계산에 포함하지만, 위험도 높은 보유 종목 TOP 3와 포트폴리오 확인 체크리스트에서는 제외합니다. 종목 상세 화면에서는 ETF 분석 모드 안내와 가격 추이를 보여주고, 매출, 영업이익, FCF, PER 같은 회사 재무제표 기반 점수 카드는 숨깁니다.

대신 ETF 상세 화면에서는 Yahoo Finance의 `fundProfile`, `summaryDetail`, `topHoldings` 데이터를 활용해 ETF 전용 지표를 보여줍니다. 운용보수는 장기 보유 비용, 순자산은 상품 규모, 거래 스프레드는 매매 비용, 상위 보유 종목 집중도는 분산 효과, NAV 괴리는 시장 가격과 순자산가치 차이를 확인하는 용도입니다. 데이터가 제공되는 경우 상위 보유 종목, 섹터 비중, 주식·채권·현금 배분도 함께 표시합니다.

포트폴리오 화면에서는 ETF 카드 안에 상위 구성 종목을 표시합니다. 각 구성 종목은 ETF 내 비중과 현재 포트폴리오 기준 간접 노출 비중을 함께 보여주며, 사용자가 직접 보유한 종목과 겹치면 `직접 보유` 배지로 강조합니다. 예를 들어 S&P500 ETF를 보유하면서 AAPL, MSFT, NVDA를 직접 보유하면 ETF 카드에서 해당 종목의 구성 비중과 중복 노출을 함께 확인할 수 있습니다.

Yahoo Finance provider는 응답의 `quoteType` 또는 `typeDisp` 값을 이용해 ETF와 펀드 여부를 구분합니다. 상품 유형을 확인할 수 없는 경우에는 기존 종목 진단 흐름과 호환되도록 개별 기업으로 처리합니다.

## 테스트와 검증

```bash
npm test
npm run lint
npm run build
```

`STOCK_DATA_PROVIDER=yahoo` 또는 `opendart` 상태에서 빌드하거나 서버 렌더링을 수행하면 외부 요청이 발생할 수 있습니다. 네트워크가 제한된 환경에서는 `STOCK_DATA_PROVIDER=mock`을 사용하면 안정적으로 검증할 수 있습니다.

## 데이터 주의사항

- `mock` provider의 데이터는 개발과 데모를 위한 예시 데이터입니다.
- `yahoo` provider의 데이터는 Yahoo Finance 응답에 의존하며, 일부 재무지표는 제공되지 않거나 null로 표시될 수 있습니다.
- `opendart` provider는 OpenDART 사업보고서 재무제표로 국내 종목 재무지표를 보강하지만, 현재가와 시가총액은 Yahoo Finance 응답을 계속 사용합니다.
- `tossinvest` provider는 토스증권 Open API로 현재가, 통화, 종목명, 시장, 발행주식수를 보강하지만, 재무제표와 밸류에이션 지표는 Yahoo Finance 응답을 계속 사용합니다.
- 주요 화면은 데이터 기준일과 provider 정보를 함께 표시합니다.
- 이 서비스는 재무지표 기반 정보 제공 도구이며, 실제 투자 판단과 손익 책임은 사용자 본인에게 있습니다.

## 향후 확장 계획

- SEC EDGAR 연동
- KRX 시세 연동
- OpenDART 분기보고서와 현금흐름표 계정 매핑 고도화
- 업종 평균 비교
- Watchlist 알림
- 실적 발표일 알림
