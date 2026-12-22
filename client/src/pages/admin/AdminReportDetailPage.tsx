import { useCallback, useEffect, useRef, useState } from 'react';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlineOutlined';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  Skeleton,
  Snackbar,
  Stack,
  Typography,
} from '@mui/material';
import { Link as RouterLink, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { getReport, getReports, updateReportStatus } from '../../api/reports';
import { ReportPhotos } from '../citizen/ReportPhotoField';
import {
  REPORT_STATUSES,
  REPORT_STATUS_STYLE,
  REPORT_TYPE_STYLE,
  formatReportDateKst,
  getAdminDemoSession,
  isSuppressAdminReturnPath,
  type Report,
  type ReportStatus,
} from '../../mock/reports';

type DetailLocationState = {
  orderedIds?: unknown;
  listSearch?: unknown;
} | null;

function parseOrderedIds(state: unknown): number[] | null {
  if (!state || typeof state !== 'object') return null;
  const raw = (state as DetailLocationState)?.orderedIds;
  if (!Array.isArray(raw)) return null;
  const valid = raw.filter((v): v is number => typeof v === 'number' && Number.isInteger(v) && v > 0);
  return valid.length > 0 ? valid : null;
}

function parseListSearch(state: unknown): string {
  if (!state || typeof state !== 'object') return '';
  const raw = (state as DetailLocationState)?.listSearch;
  return typeof raw === 'string' && raw.startsWith('?') ? raw : '';
}

const URGENCY_LABELS: Record<1 | 2 | 3, { label: string; bg: string; color: string }> = {
  1: { label: '긴급도 1 · 낮음', bg: '#F1F5F9', color: '#475569' },
  2: { label: '긴급도 2 · 보통', bg: '#FEFCE8', color: '#A16207' },
  3: { label: '긴급도 3 · 높음', bg: '#FEF2F2', color: '#B91C1C' },
};

export function AdminReportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const parsedId = id && /^\d+$/.test(id) ? Number(id) : NaN;
  const stateOrderedIds = parseOrderedIds(location.state);
  const listSearch = parseListSearch(location.state);
  const backToListPath = `/admin/reports${listSearch}`;

  const [report, setReport] = useState<Report | null>(null);
  const [orderedIds, setOrderedIds] = useState<number[]>(() => stateOrderedIds ?? []);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [confirmTargetStatus, setConfirmTargetStatus] = useState<ReportStatus | null>(null);
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const mountedRef = useRef(true);
  const isLoggedIn = getAdminDemoSession();

  useEffect(() => {
    if (!isLoggedIn) return;
    if (stateOrderedIds) {
      setOrderedIds(stateOrderedIds);
      return;
    }

    let active = true;
    getReports()
      .then((list) => {
        if (!active) return;
        setOrderedIds(list.map((item) => item.id));
      })
      .catch(() => {
        // 연속 이동용 목록 조회 실패 시 기본 네비게이션만 유지
      });

    return () => {
      active = false;
    };
  }, [isLoggedIn, location.state]);

  const loadReportDetail = useCallback(async () => {
    setLoading(true);
    setFeedbackMessage('');
    setErrorMessage('');
    setConfirmTargetStatus(null);
    setSnackbarOpen(false);
    try {
      const data = await getReport(parsedId);
      if (!mountedRef.current) return;
      setReport(data);
    } catch (error) {
      if (!mountedRef.current) return;
      setErrorMessage(
        error instanceof Error ? error.message : '제보 상세 정보를 불러오는 중 오류가 발생했습니다.',
      );
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [parsedId]);

  useEffect(() => {
    if (!isLoggedIn) return;
    mountedRef.current = true;
    void loadReportDetail();
    return () => {
      mountedRef.current = false;
    };
  }, [isLoggedIn, loadReportDetail]);

  const handleStatusChange = async (nextStatus: ReportStatus) => {
    if (!report || updating) return;
    setUpdating(true);
    setErrorMessage('');
    try {
      const updated = await updateReportStatus(report.id, nextStatus);
      if (!mountedRef.current) return;

      if (!updated) {
        setErrorMessage('해당 제보를 찾을 수 없어 처리 상태를 변경하지 못했습니다.');
        return;
      }

      setReport(updated);
      setFeedbackMessage(`신고 #${updated.id}의 처리 상태를 '${updated.status}'(으)로 반영했습니다.`);
      setSnackbarOpen(true);
    } catch (error) {
      if (!mountedRef.current) return;
      setErrorMessage(
        error instanceof Error ? error.message : '처리 상태 변경 중 오류가 발생했습니다.',
      );
    } finally {
      if (mountedRef.current) {
        setUpdating(false);
      }
    }
  };

  const handleStatusClick = (nextStatus: ReportStatus) => {
    if (!report || updating) return;
    if (nextStatus === report.status) return;

    const currentIdx = REPORT_STATUSES.indexOf(report.status);
    const nextIdx = REPORT_STATUSES.indexOf(nextStatus);

    if (nextIdx > currentIdx) {
      void handleStatusChange(nextStatus);
      return;
    }

    setConfirmTargetStatus(nextStatus);
  };

  const handleConfirmRollback = () => {
    if (!confirmTargetStatus) return;
    const target = confirmTargetStatus;
    setConfirmTargetStatus(null);
    void handleStatusChange(target);
  };

  if (!isLoggedIn) {
    const redirectState = isSuppressAdminReturnPath()
      ? undefined
      : { from: `${location.pathname}${location.search}` };
    return <Navigate to="/admin/login" replace state={redirectState} />;
  }

  if (loading) {
    return (
      <Stack spacing={2.5} aria-label="제보 상세 불러오는 중">
        <Stack
          direction="row"
          spacing={1.5}
          useFlexGap
          sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}
        >
          <Skeleton variant="text" width={132} height={32} />
          <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center' }}>
            <Skeleton variant="rounded" width={88} height={32} />
            <Skeleton variant="text" width={48} height={24} />
            <Skeleton variant="rounded" width={88} height={32} />
            <Skeleton variant="text" width={84} height={28} />
          </Stack>
        </Stack>

        <Card>
          <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
            <Stack spacing={3}>
              <Stack
                direction="row"
                spacing={1}
                useFlexGap
                sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}
              >
                <Stack direction="row" spacing={1} useFlexGap>
                  <Skeleton variant="rounded" width={64} height={24} />
                  <Skeleton variant="rounded" width={108} height={24} />
                </Stack>
                <Skeleton variant="text" width={132} height={20} />
              </Stack>

              <Box>
                <Skeleton variant="text" width={260} height={18} sx={{ mb: 1 }} />
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} useFlexGap>
                  <Skeleton variant="rounded" height={46} sx={{ flex: 1 }} />
                  <Skeleton variant="rounded" height={46} sx={{ flex: 1 }} />
                  <Skeleton variant="rounded" height={46} sx={{ flex: 1 }} />
                </Stack>
              </Box>

              <Divider />

              <Stack spacing={2}>
                <Box>
                  <Skeleton variant="text" width={72} height={18} sx={{ mb: 0.75 }} />
                  <Skeleton variant="text" width="52%" height={26} />
                </Box>
                <Box>
                  <Skeleton variant="text" width={72} height={18} sx={{ mb: 0.75 }} />
                  <Skeleton variant="rounded" height={72} />
                </Box>
                <Box>
                  <Skeleton variant="text" width={80} height={18} sx={{ mb: 0.75 }} />
                  <Skeleton variant="rounded" height={48} />
                </Box>
              </Stack>
            </Stack>
          </CardContent>
        </Card>
      </Stack>
    );
  }

  if (!report && errorMessage) {
    return (
      <Stack spacing={2}>
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void loadReportDetail()}>
              다시 시도
            </Button>
          }
        >
          {errorMessage}
        </Alert>
        <Card>
          <CardContent sx={{ p: { xs: 3, sm: 4 }, textAlign: 'center' }}>
            <Stack spacing={2} sx={{ alignItems: 'center', py: 2 }}>
              <Typography variant="h2" component="h1">
                제보 상세 정보를 불러오지 못했습니다
              </Typography>
              <Typography variant="body2" color="text.secondary">
                서버 연결 상태를 확인한 뒤 다시 시도하거나 목록으로 돌아가 주세요.
              </Typography>
              <Stack direction="row" spacing={1.5} useFlexGap>
                <Button variant="outlined" color="primary" onClick={() => void loadReportDetail()}>
                  다시 시도
                </Button>
                <Button
                  component={RouterLink}
                  to={backToListPath}
                  variant="contained"
                  color="primary"
                  startIcon={<ArrowBackIcon />}
                >
                  제보 목록으로 돌아가기
                </Button>
              </Stack>
            </Stack>
          </CardContent>
        </Card>
      </Stack>
    );
  }

  if (!report) {
    return (
      <Card>
        <CardContent sx={{ p: { xs: 3, sm: 4 }, textAlign: 'center' }}>
          <Stack spacing={2} sx={{ alignItems: 'center', py: 2 }}>
            <Chip
              label="404 NOT FOUND"
              size="small"
              className="tabular-nums"
              sx={{ bgcolor: '#FEF2F2', color: '#B91C1C', fontWeight: 700 }}
            />
            <Typography variant="h2" component="h1">
              요청하신 제보를 찾을 수 없습니다
            </Typography>
            <Typography variant="body2" color="text.secondary">
              잘못된 신고 번호({id ?? '-'})이거나 삭제된 제보입니다. 제보 처리함으로 돌아가 다시 확인해 주세요.
            </Typography>
            <Button
              component={RouterLink}
              to={backToListPath}
              variant="contained"
              color="primary"
              startIcon={<ArrowBackIcon />}
            >
              제보 목록으로 돌아가기
            </Button>
          </Stack>
        </CardContent>
      </Card>
    );
  }

  const statusStyle = REPORT_STATUS_STYLE[report.status];
  const typeStyle = REPORT_TYPE_STYLE[report.type];
  const currentIndex = orderedIds.indexOf(report.id);
  const hasSequence = currentIndex !== -1 && orderedIds.length > 0;
  const prevId = hasSequence && currentIndex > 0 ? orderedIds[currentIndex - 1] : null;
  const nextId =
    hasSequence && currentIndex < orderedIds.length - 1 ? orderedIds[currentIndex + 1] : null;

  const handleMoveToReport = (targetId: number | null) => {
    if (targetId === null) return;
    navigate(`/admin/reports/${targetId}`, { state: { orderedIds, listSearch } });
  };

  return (
    <Stack spacing={2.5}>
      <Stack
        direction="row"
        spacing={1.5}
        useFlexGap
        sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}
      >
        <Button
          component={RouterLink}
          to={backToListPath}
          variant="text"
          color="inherit"
          sx={{ color: 'text.secondary', px: 1 }}
        >
          ← 목록으로 돌아가기
        </Button>

        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          sx={{ alignItems: 'center', flexWrap: 'wrap' }}
        >
          <Button
            variant="outlined"
            color="inherit"
            size="small"
            disabled={prevId === null}
            onClick={() => handleMoveToReport(prevId)}
            sx={{
              color: 'text.primary',
              borderColor: 'divider',
              bgcolor: 'background.paper',
            }}
          >
            ← 이전 제보
          </Button>
          <Typography
            variant="body2"
            className="tabular-nums"
            sx={{
              px: 1,
              fontWeight: 600,
              color: 'text.secondary',
              minWidth: 52,
              textAlign: 'center',
            }}
          >
            {hasSequence ? `${currentIndex + 1} / ${orderedIds.length}` : '— / —'}
          </Typography>
          <Button
            variant="outlined"
            color="inherit"
            size="small"
            disabled={nextId === null}
            onClick={() => handleMoveToReport(nextId)}
            sx={{
              color: 'text.primary',
              borderColor: 'divider',
              bgcolor: 'background.paper',
            }}
          >
            다음 제보 →
          </Button>
          <Typography
            variant="body1"
            className="tabular-nums"
            sx={{ fontWeight: 700, color: 'text.primary', ml: 0.5 }}
          >
            신고 번호 #{report.id}
          </Typography>
        </Stack>
      </Stack>

      {errorMessage && (
        <Alert severity="error" onClose={() => setErrorMessage('')}>
          {errorMessage}
        </Alert>
      )}

      {feedbackMessage && (
        <Alert severity="success" onClose={() => setFeedbackMessage('')}>
          {feedbackMessage}
        </Alert>
      )}

      <Card>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Stack spacing={3}>
            <Stack
              direction="row"
              spacing={1.25}
              useFlexGap
              sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}
            >
              <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <Chip
                  label={report.type}
                  size="small"
                  sx={{ fontWeight: 700, bgcolor: typeStyle.bg, color: typeStyle.color }}
                />
                <Chip
                  label={`현재 상태: ${report.status}`}
                  size="small"
                  sx={{
                    fontWeight: 700,
                    bgcolor: statusStyle.bg,
                    color: statusStyle.color,
                    border: '1px solid',
                    borderColor: statusStyle.border,
                  }}
                />
              </Stack>

              <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: 'center' }}>
                <ScheduleOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
                <Typography variant="body2" color="text.secondary" className="tabular-nums">
                  {formatReportDateKst(report.createdAt)}
                </Typography>
              </Stack>
            </Stack>

            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 1 }}>
                처리 상태 변경 (다음 단계는 즉시 반영 · 이전 단계는 확인 후 변경)
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} useFlexGap>
                {REPORT_STATUSES.map((status, idx) => {
                  const isCurrent = report.status === status;
                  const stepStyle = REPORT_STATUS_STYLE[status];
                  return (
                    <Button
                      key={status}
                      variant={isCurrent ? 'contained' : 'outlined'}
                      disabled={updating}
                      onClick={() => handleStatusClick(status)}
                      startIcon={isCurrent ? <CheckCircleOutlineIcon /> : undefined}
                      sx={{
                        flex: 1,
                        py: 1.25,
                        fontWeight: 700,
                        bgcolor: isCurrent ? stepStyle.color : '#FFFFFF',
                        color: isCurrent ? '#FFFFFF' : 'text.primary',
                        borderColor: isCurrent ? stepStyle.color : 'divider',
                        '&:hover': {
                          bgcolor: isCurrent ? stepStyle.color : stepStyle.bg,
                          borderColor: stepStyle.color,
                        },
                      }}
                    >
                      {idx + 1}. {status}
                    </Button>
                  );
                })}
              </Stack>
            </Box>

            <Divider />

            <Stack spacing={2}>
              <Box>
                <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: 'center', mb: 0.75 }}>
                  <PlaceOutlinedIcon sx={{ fontSize: 18, color: 'primary.main' }} />
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                    위치 주소
                  </Typography>
                </Stack>
                <Typography variant="body1" sx={{ fontWeight: 600 }}>
                  {report.address}
                </Typography>
              </Box>

              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.75 }}>
                  신고 내용
                </Typography>
                <Box
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    bgcolor: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                  }}
                >
                  <Typography variant="body1">{report.content}</Typography>
                </Box>
              </Box>

              {report.photos && report.photos.length > 0 && (
                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.75 }}>
                    첨부 사진 {report.photos.length}장
                  </Typography>
                  <ReportPhotos photos={report.photos} />
                </Box>
              )}

              {report.urgency && (
                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.75 }}>
                    긴급도 분류
                  </Typography>
                  <Chip
                    label={URGENCY_LABELS[report.urgency].label}
                    size="small"
                    sx={{
                      fontWeight: 700,
                      bgcolor: URGENCY_LABELS[report.urgency].bg,
                      color: URGENCY_LABELS[report.urgency].color,
                    }}
                  />
                </Box>
              )}
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      <Dialog
        open={confirmTargetStatus !== null}
        onClose={() => setConfirmTargetStatus(null)}
        aria-labelledby="rollback-status-dialog-title"
        aria-describedby="rollback-status-dialog-description"
      >
        <DialogTitle id="rollback-status-dialog-title" sx={{ fontWeight: 700 }}>
          이전 단계로 상태를 되돌리시겠습니까?
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="rollback-status-dialog-description" sx={{ color: 'text.secondary' }}>
            {confirmTargetStatus
              ? `신고 #${report.id}의 현재 상태('${report.status}')를 '${confirmTargetStatus}'(으)로 되돌립니다. 실수로 변경했거나 현장 재확인이 필요한 경우에만 진행해 주세요.`
              : ''}
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button
            variant="outlined"
            color="inherit"
            onClick={() => setConfirmTargetStatus(null)}
            sx={{ color: 'text.secondary', borderColor: 'divider' }}
          >
            취소
          </Button>
          <Button
            variant="contained"
            color="warning"
            onClick={handleConfirmRollback}
            sx={{
              bgcolor: '#D97706',
              color: '#FFFFFF',
              '&:hover': { bgcolor: '#B45309' },
            }}
          >
            되돌리기 확인
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbarOpen}
        autoHideDuration={3000}
        onClose={() => setSnackbarOpen(false)}
        message={feedbackMessage}
      />
    </Stack>
  );
}
