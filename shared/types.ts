// 분리온 공통 타입 — client(화면)와 server(서버)가 함께 import 해서 쓴다.
// 이 파일을 바꾸면 양쪽에 모두 영향이 가므로, 수정은 PR로 팀과 공유한 뒤 반영한다.

/** 분리배출 품목 하나 */
export type Item = {
  id: number; // 품목 고유 번호
  name: string; // 품목 이름 (예: "페트병")
  category: string; // 분류 (예: "플라스틱", "종이", "일반쓰레기")
  howTo: string; // 올바른 배출 방법
  caution: string; // 배출 시 주의사항
  isCommonMistake: boolean; // 사람들이 자주 잘못 버리는 품목인지 여부
};

/** 신고 종류 */
export type ReportType = '무단투기' | '오배출' | '수거누락' | '기타';

/** 신고 처리 상태 */
export type ReportStatus = '접수' | '처리중' | '완료';

/** 신고 한 건 */
export type Report = {
  id: number; // 신고 고유 번호 (서버가 자동 부여)
  type: ReportType; // 신고 종류
  content: string; // 신고 내용 (빈 문자열 불가)
  address: string; // 신고 위치 주소
  status: ReportStatus; // 처리 상태 (새 신고는 '접수'로 시작)
  createdAt: string; // 신고 시각, ISO 8601 형식 (예: "2026-12-19T12:00:00.000Z")
  urgency?: 1 | 2 | 3; // 긴급도 (1 낮음 ~ 3 높음) — 지금은 비워 두고, 나중에 Azure AI가 채울 자리
  photos?: string[]; // 제보 사진 (data URL, 최대 3장). 사진이 없으면 이 칸이 없다
};

// ---- 아래는 편의용 추가 항목 (위 타입 이름은 그대로 두고 덧붙인 것) ----

/** 서버에서 type/status 값이 올바른지 검사할 때 쓰는 목록 */
export const REPORT_TYPES: ReportType[] = ['무단투기', '오배출', '수거누락', '기타'];
export const REPORT_STATUSES: ReportStatus[] = ['접수', '처리중', '완료'];

/** POST /api/reports 요청 body */
export type CreateReportBody = {
  type: ReportType; // 신고 종류
  content: string; // 신고 내용
  address: string; // 신고 위치 주소
  photos?: string[]; // 제보 사진 (선택, 최대 3장). 'data:image/jpeg;base64,...' 형식
};

/** PATCH /api/reports/:id 요청 body */
export type UpdateReportStatusBody = {
  status: ReportStatus; // 바꿀 처리 상태
};

/** 실패 응답(400, 404 등)의 공통 모양 */
export type ErrorResponse = {
  error: string; // 사람이 읽을 수 있는 에러 메시지
};

// ---- 주민 회원 (회원가입·로그인) ----

/** 로그인한 주민 정보 (비밀번호는 절대 담지 않는다) */
export type AuthUser = {
  id: number; // 회원 고유 번호 (서버가 자동 부여)
  name: string; // 이름(닉네임)
  email: string; // 로그인 아이디로 쓰는 이메일
};

/** POST /api/auth/signup 요청 body */
export type SignupBody = {
  name: string;
  email: string;
  password: string; // 8자 이상
};

/** POST /api/auth/login 요청 body */
export type LoginBody = {
  email: string;
  password: string;
};

/** 회원가입·로그인 성공 응답. 이후 요청에 'Authorization: Bearer {token}' 을 붙인다 */
export type AuthResponse = {
  token: string;
  user: AuthUser;
};
