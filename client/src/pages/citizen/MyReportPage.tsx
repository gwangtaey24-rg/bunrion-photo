// 화면 4 · 내 제보 (/my-report)
// 배치: (로그인했으면) 내 제보 목록 → 제보 번호 입력 + 조회 → 결과 카드(종류, 내용, 주소, 상태 칩, 등록 시각)
// (docs/design-guide.md 5장). 로그인은 선택이라, 로그인하지 않아도 번호로 조회할 수 있다.

import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Divider,
  Link,
  List,
  ListItemButton,
  Stack,
  Step,
  StepLabel,
  Stepper,
  TextField,
  Typography,
} from '@mui/material';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { REPORT_STATUSES, type Report } from '../../../../shared/types';
import { useCitizenUser, saveCitizenSession } from './citizenAuth';
import { StatusChip } from './citizenUi';
import { ApiError, errorMessage, getMyReports, getReport } from './mock';
import { ReportPhotos } from './ReportPhotoField';

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' });
}

export function MyReportPage() {
  // 제보하기 화면에서 넘어오면 /my-report?id=7 처럼 번호가 붙어 있다.
  const [searchParams, setSearchParams] = useSearchParams();
  const idFromUrl = searchParams.get('id') ?? '';

  const [input, setInput] = useState(idFromUrl);
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lookup = useCallback((id: string) => {
    let ignore = false;
    setLoading(true);
    setError(null);
    setReport(null);
    getReport(id)
      .then((result) => {
        if (!ignore) setReport(result);
      })
      .catch((err: unknown) => {
        if (!ignore) setError(errorMessage(err));
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, []);

  // URL의 번호가 바뀔 때마다 조회 (폼 제출도 URL을 바꾸는 방식으로 통일)
  useEffect(() => {
    setInput(idFromUrl);
    if (!idFromUrl) {
      setReport(null);
      setError(null);
      return;
    }
    return lookup(idFromUrl);
  }, [idFromUrl, lookup]);

  const trimmed = input.trim();
  const isValidInput = /^\d+$/.test(trimmed) && Number(trimmed) > 0;

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isValidInput) return;
    if (trimmed === idFromUrl) {
      lookup(trimmed); // 같은 번호를 다시 조회하면 최신 상태로 새로고침
    } else {
      setSearchParams({ id: trimmed });
    }
  };

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h1" gutterBottom>
          내 제보 현황
        </Typography>
        <Typography color="text.secondary">
          제보할 때 받은 번호를 입력하면 지금 어디까지 처리됐는지 알려 드려요.
        </Typography>
      </Box>

      <MyReportList selectedId={idFromUrl} onSelect={(id) => setSearchParams({ id: String(id) })} />

      <Card>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Stack
            component="form"
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            onSubmit={handleSubmit}
            noValidate
          >
            <TextField
              label="제보 번호"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="예: 1"
              error={trimmed !== '' && !isValidInput}
              helperText={trimmed !== '' && !isValidInput ? '숫자만 입력해 주세요.' : ' '}
              slotProps={{ htmlInput: { inputMode: 'numeric' } }}
              sx={{ flex: 1 }}
            />
            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={!isValidInput || loading}
              sx={{ alignSelf: { sm: 'flex-start' }, height: 56, px: 4 }}
            >
              {loading ? '조회 중…' : '조회'}
            </Button>
          </Stack>
        </CardContent>
      </Card>

      {error && (
        <Alert
          severity="error"
          action={
            <Button component={RouterLink} to="/report" color="inherit" size="small">
              제보하기
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {report && <ReportStatusCard report={report} />}
    </Stack>
  );
}

/** 로그인한 주민의 제보 목록. 로그인하지 않았으면 로그인 안내를 보여 준다. */
function MyReportList({ selectedId, onSelect }: { selectedId: string; onSelect: (id: number) => void }) {
  const user = useCitizenUser();
  const [reports, setReports] = useState<Report[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let ignore = false;
    setReports(null);
    setError(null);
    getMyReports()
      .then((result) => {
        if (!ignore) setReports(result);
      })
      .catch((err: unknown) => {
        if (ignore) return;
        // 서버를 다시 켜면 로그인 정보가 사라진다 → 이 브라우저도 로그아웃 처리
        if (err instanceof ApiError && err.status === 401) saveCitizenSession(null);
        else setError(errorMessage(err));
      });
    return () => {
      ignore = true;
    };
  }, [user, selectedId]); // 상세를 열 때마다 목록 상태도 새로 고친다

  if (!user) {
    return (
      <Alert
        severity="info"
        action={
          <Button component={RouterLink} to="/login?next=/my-report" color="inherit" size="small">
            로그인
          </Button>
        }
      >
        로그인하고 제보하면 번호를 몰라도 내 제보를 여기서 모아 볼 수 있어요.
      </Alert>
    );
  }

  return (
    <Card component="section">
      <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
        <Typography variant="h2" sx={{ mb: 1.5 }}>
          {user.name}님의 제보{' '}
          {reports && (
            <Typography component="span" color="text.secondary" sx={{ fontWeight: 400 }}>
              {reports.length}건
            </Typography>
          )}
        </Typography>

        {error && <Alert severity="error">{error}</Alert>}
        {!error && reports === null && <Typography color="text.secondary">불러오는 중…</Typography>}
        {reports && reports.length === 0 && (
          <Typography color="text.secondary">
            아직 낸 제보가 없어요.{' '}
            <Link component={RouterLink} to="/report" sx={{ fontWeight: 600 }}>
              제보하러 가기
            </Link>
          </Typography>
        )}

        {reports && reports.length > 0 && (
          <List disablePadding sx={{ mx: { xs: -1, sm: -1.5 } }}>
            {reports.map((r) => (
              <ListItemButton
                key={r.id}
                selected={String(r.id) === selectedId}
                onClick={() => onSelect(r.id)}
                sx={{ borderRadius: 2, gap: 1.5, alignItems: 'center' }}
              >
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography variant="body2" color="text.secondary">
                    {r.id}번 · {r.type} · {formatDate(r.createdAt)}
                  </Typography>
                  <Typography noWrap sx={{ fontWeight: 600 }}>
                    {r.content}
                  </Typography>
                </Box>
                <StatusChip status={r.status} />
              </ListItemButton>
            ))}
          </List>
        )}
      </CardContent>
    </Card>
  );
}

function ReportStatusCard({ report }: { report: Report }) {
  const activeStep = REPORT_STATUSES.indexOf(report.status);

  return (
    <Card component="section">
      <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
        <Stack spacing={3}>
          <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="h2" component="h2">
              제보 {report.id}번
            </Typography>
            <StatusChip status={report.status} size="medium" />
          </Stack>

          <Stepper
            activeStep={report.status === '완료' ? REPORT_STATUSES.length : activeStep}
            alternativeLabel
          >
            {REPORT_STATUSES.map((step) => (
              <Step key={step}>
                <StepLabel>{step}</StepLabel>
              </Step>
            ))}
          </Stepper>

          <Divider />

          <Stack component="dl" spacing={1.5} sx={{ m: 0 }}>
            <InfoRow label="종류" value={report.type} />
            <InfoRow label="내용" value={report.content} />
            <InfoRow label="주소" value={report.address} />
            <InfoRow label="등록 시각" value={formatDate(report.createdAt)} />
          </Stack>

          {report.photos && report.photos.length > 0 && <ReportPhotos photos={report.photos} />}
        </Stack>
      </CardContent>
    </Card>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <Stack direction="row" spacing={2}>
      <Typography component="dt" variant="body2" color="text.secondary" sx={{ width: 72, flexShrink: 0 }}>
        {label}
      </Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
        {value}
      </Typography>
    </Stack>
  );
}
