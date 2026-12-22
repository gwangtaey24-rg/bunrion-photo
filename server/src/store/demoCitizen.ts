import type { CreateReportBody, ReportStatus } from '../../../shared/types';
import { createReport, updateReportStatus } from './reports';
import { createUser } from './users';

// 발표·시연용 주민 계정 (담당자 데모 계정처럼 로그인 화면의 '자동 입력' 버튼으로 채운다)
// 서버가 켜질 때 index.ts에서 한 번 만든다. 테스트에는 들어가지 않는다.
export const DEMO_CITIZEN = { name: '시연 주민', email: 'citizen@bunrion.kr', password: 'bunrion1234' };

export function seedDemoCitizen(): void {
  const user = createUser(DEMO_CITIZEN.name, DEMO_CITIZEN.email, DEMO_CITIZEN.password);
  if (!user) return;

  // 처리함이 비어 보이지 않게 상태가 서로 다른 제보 3건을 미리 넣어 둔다
  const samples: Array<CreateReportBody & { status: ReportStatus }> = [
    { type: '무단투기', content: '아파트 후문 옆 공터에 가구가 버려져 있어요.', address: '대전 서구 탄방동 512', status: '접수' },
    { type: '오배출', content: '분리수거장 캔 수거함에 일반 쓰레기가 섞여 있어요.', address: '대전 서구 탄방동 515', status: '처리중' },
    { type: '수거누락', content: '지난주 내놓은 대형폐기물 스티커 붙은 의자가 그대로예요.', address: '대전 서구 탄방동 520', status: '완료' },
  ];
  for (const { status, ...body } of samples) {
    const report = createReport(body, user.id);
    if (status !== '접수') updateReportStatus(report.id, status);
  }
}
