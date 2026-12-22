import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  REPORT_STATUSES,
  REPORT_TYPES,
  type ReportStatus,
  type ReportType,
} from '../../shared/types';
import { authRouter } from './routes/auth';
import { itemsRouter } from './routes/items';
import { reportsRouter } from './routes/reports';

export const SHARED_REPORT_SCHEMA_META: {
  reportTypes: readonly ReportType[];
  reportStatuses: readonly ReportStatus[];
} = {
  reportTypes: REPORT_TYPES,
  reportStatuses: REPORT_STATUSES,
};

export const app = express();

app.use(cors());
// 제보 사진(최대 3장, 화면에서 줄여서 보냄)이 JSON에 들어가므로 기본 한도(100kb)보다 크게 둔다
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    ok: true,
    service: 'bunrion-server',
  });
});

app.use('/api/items', itemsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/auth', authRouter);

// 에러 처리 미들웨어 (반드시 모든 라우터 뒤, 인자 4개)
// 깨진 JSON 요청은 express.json()이 에러를 내는데, 그대로 두면 HTML 에러 페이지가 나간다
// → 약속대로 { error } JSON으로 바꿔서 응답한다
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const isJsonError =
    typeof err === 'object' && err !== null && 'type' in err && err.type === 'entity.parse.failed';
  if (isJsonError) {
    res.status(400).json({ error: '요청 JSON 형식이 올바르지 않습니다.' });
    return;
  }
  const isTooLarge =
    typeof err === 'object' && err !== null && 'type' in err && err.type === 'entity.too.large';
  if (isTooLarge) {
    res.status(413).json({ error: '사진 용량이 너무 커요. 사진 수를 줄여 다시 보내 주세요.' });
    return;
  }
  console.error(err);
  res.status(500).json({ error: '서버 오류가 발생했습니다.' });
});

export default app;
