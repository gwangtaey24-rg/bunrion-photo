import type { CreateReportBody, Report, ReportStatus, ReportType } from '../../../shared/types';

// 제보 저장소: DB 없이 서버 메모리(배열)에 저장한다.
// 서버를 끄면 사라지지만 시연에는 충분하다 (로드맵 결정). 나중에 DB로 바꿀 때 이 파일만 고치면 된다.
let reports: Report[] = [];
let nextId = 1;
// 제보 번호 → 제보한 주민 회원 번호 (로그인하고 낸 제보만). 응답(Report)에는 넣지 않는다.
const owners = new Map<number, number>();

export function createReport(body: CreateReportBody, ownerId?: number): Report {
  const report: Report = {
    id: nextId++,
    type: body.type,
    content: body.content,
    address: body.address,
    status: '접수', // 새 제보는 항상 '접수'로 시작
    createdAt: new Date().toISOString(),
    // urgency는 넣지 않는다 (나중에 Azure AI가 채울 자리)
  };
  if (body.photos && body.photos.length > 0) report.photos = body.photos; // 사진이 없으면 칸 자체를 두지 않는다
  reports.push(report);
  if (ownerId !== undefined) owners.set(report.id, ownerId);
  return report;
}

/** 한 주민이 낸 제보 목록 (최신순) */
export function listReportsByOwner(ownerId: number): Report[] {
  return listReports({}).filter((r) => owners.get(r.id) === ownerId);
}

export function listReports(filter: { type?: ReportType; status?: ReportStatus }): Report[] {
  return reports
    .filter((r) => (filter.type ? r.type === filter.type : true))
    .filter((r) => (filter.status ? r.status === filter.status : true))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id); // 최신순, 같은 시각이면 번호 큰 순
}

export function findReport(id: number): Report | undefined {
  return reports.find((r) => r.id === id);
}

export function updateReportStatus(id: number, status: ReportStatus): Report | undefined {
  const report = findReport(id);
  if (report) report.status = status;
  return report;
}

// 테스트마다 깨끗한 상태에서 시작하기 위해 비운다
export function resetReports(): void {
  reports = [];
  nextId = 1;
  owners.clear();
}

// 시연용 샘플 제보 (서버가 켜질 때 index.ts에서 한 번 넣는다)
export function seedReports(): void {
  const samples: CreateReportBody[] = [
    { type: '무단투기', content: '골목 입구에 대형 쓰레기봉투가 쌓여 있어요.', address: '대전 서구 둔산동 1001' },
    { type: '수거누락', content: '원룸 앞 재활용품이 이틀째 수거되지 않았어요.', address: '대전 유성구 궁동 220' },
    { type: '오배출', content: '음식물이 든 채로 플라스틱 수거함에 버려져 있어요.', address: '대전 중구 은행동 45' },
    { type: '기타', content: '수거함 뚜껑이 부서져 쓰레기가 날립니다.', address: '대전 동구 가양동 78' },
  ];
  samples.forEach((s) => createReport(s));
  updateReportStatus(2, '처리중');
  updateReportStatus(4, '완료');
}
