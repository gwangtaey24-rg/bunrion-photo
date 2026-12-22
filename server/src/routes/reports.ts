import { Router } from 'express';
import { z } from 'zod';
import {
  REPORT_STATUSES,
  REPORT_TYPES,
  type ErrorResponse,
  type ReportStatus,
  type ReportType,
} from '../../../shared/types';
import { createReport, findReport, listReports, updateReportStatus } from '../store/reports';
import { currentUser } from '../auth/currentUser';
import { parseId } from '../utils/parseId';

// /api/reports 아래의 주소들을 담당하는 라우터
export const reportsRouter = Router();

const INVALID_ID = '유효하지 않은 신고 ID입니다.';
const NOT_FOUND = '신고를 찾을 수 없습니다.';
const INVALID_STATUS = "status 값은 '접수', '처리중', '완료' 중 하나여야 합니다.";

// ---- 입력 검사 규칙 (zod) ----
// z.object는 정의하지 않은 필드(예: urgency)를 자동으로 버린다 → "urgency는 무시" 규칙이 저절로 지켜짐
const createReportSchema = z.object({
  type: z.enum(REPORT_TYPES as [ReportType, ...ReportType[]], {
    error: '신고 종류가 올바르지 않습니다.',
  }),
  content: z
    .string({ error: '신고 내용을 입력해 주세요.' })
    .trim() // 앞뒤 공백 제거 → 공백만 있으면 빈 문자열이 됨
    .min(1, { error: '신고 내용을 입력해 주세요.' }),
  address: z
    .string({ error: '주소를 입력해 주세요.' })
    .trim()
    .min(1, { error: '주소를 입력해 주세요.' }),
  // 사진은 선택. 화면에서 줄인 JPEG/PNG/WebP 사진을 data URL 문자열로 받는다 (최대 3장, 한 장 약 1.5MB 이하)
  photos: z
    .array(
      z
        .string({ error: '사진 형식이 올바르지 않습니다.' })
        .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, { error: '사진 형식이 올바르지 않습니다.' })
        .max(2_000_000, { error: '사진 한 장의 용량이 너무 커요.' }),
      { error: '사진 형식이 올바르지 않습니다.' },
    )
    .max(3, { error: '사진은 최대 3장까지 보낼 수 있어요.' })
    .optional(),
});

const updateStatusSchema = z.object({
  status: z.enum(REPORT_STATUSES as [ReportStatus, ...ReportStatus[]], { error: INVALID_STATUS }),
});

function sendError(res: import('express').Response, code: number, message: string) {
  const body: ErrorResponse = { error: message };
  res.status(code).json(body);
}

// POST /api/reports → 201 + 저장된 Report
reportsRouter.post('/', (req, res) => {
  const parsed = createReportSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    sendError(res, 400, parsed.error.issues[0].message); // 첫 번째 문제만 알려 준다
    return;
  }
  // 로그인한 주민이 낸 제보면 그 회원의 제보로 기록한다 (로그인 없이도 제보는 가능)
  res.status(201).json(createReport(parsed.data, currentUser(req)?.id));
});

// GET /api/reports?type=&status= → Report[]
// 미전달이나 빈 문자열("")은 필터 제외, 목록에 없는 값이면 400
reportsRouter.get('/', (req, res) => {
  const { type, status } = req.query;

  const isValid = (value: unknown, allowed: readonly string[]) =>
    value === undefined || value === '' || (typeof value === 'string' && allowed.includes(value));

  if (!isValid(type, REPORT_TYPES) || !isValid(status, REPORT_STATUSES)) {
    sendError(res, 400, '유효하지 않은 필터 값입니다.');
    return;
  }

  res.json(
    listReports({
      type: type ? (type as ReportType) : undefined,
      status: status ? (status as ReportStatus) : undefined,
    }),
  );
});

// GET /api/reports/:id → Report (형식 오류 400, 없으면 404)
reportsRouter.get('/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return sendError(res, 400, INVALID_ID);

  const report = findReport(id);
  if (!report) return sendError(res, 404, NOT_FOUND);

  res.json(report);
});

// PATCH /api/reports/:id (body: { status }) → 바뀐 Report
// 역방향 변경(완료 → 접수)과 같은 상태 재요청도 허용 (API.md 확정 정책)
reportsRouter.patch('/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return sendError(res, 400, INVALID_ID);

  const parsed = updateStatusSchema.safeParse(req.body ?? {});
  if (!parsed.success) return sendError(res, 400, INVALID_STATUS);

  const report = updateReportStatus(id, parsed.data.status);
  if (!report) return sendError(res, 404, NOT_FOUND);

  res.json(report);
});
