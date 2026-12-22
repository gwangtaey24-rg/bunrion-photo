import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import FilterListOutlinedIcon from '@mui/icons-material/FilterListOutlined';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import RestartAltOutlinedIcon from '@mui/icons-material/RestartAltOutlined';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Collapse,
  Divider,
  IconButton,
  InputAdornment,
  LinearProgress,
  List,
  ListItemButton,
  MenuItem,
  Select,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Link as RouterLink, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { getReports } from '../../api/reports';
import {
  DAEJEON_DISTRICTS,
  REPORT_STATUSES,
  REPORT_STATUS_STYLE,
  REPORT_TYPES,
  REPORT_TYPE_STYLE,
  extractReportDistrict,
  formatReportDateKst,
  getAdminDemoSession,
  isSuppressAdminReturnPath,
  type Report,
  type ReportDistrict,
  type ReportStatus,
  type ReportType,
} from '../../mock/reports';

function matchesSearchKeyword(report: Report, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  const idLabel = `#${report.id}`;
  return (
    idLabel.includes(normalizedQuery) ||
    String(report.id).includes(normalizedQuery) ||
    report.address.toLowerCase().includes(normalizedQuery) ||
    report.content.toLowerCase().includes(normalizedQuery)
  );
}

type SortMode = 'newest' | 'oldest' | 'pending_first';

const STATUS_SORT_PRIORITY: Record<ReportStatus, number> = {
  접수: 0,
  처리중: 1,
  완료: 2,
};

const SORT_OPTIONS: Array<{ value: SortMode; label: string }> = [
  { value: 'newest', label: '최신순' },
  { value: 'pending_first', label: '미처리 우선' },
  { value: 'oldest', label: '오래된순' },
];

function getTimestamp(iso: string): number {
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

function sortReports(reports: Report[], sortMode: SortMode): Report[] {
  return [...reports].sort((a, b) => {
    if (sortMode === 'oldest') {
      const timeDiff = getTimestamp(a.createdAt) - getTimestamp(b.createdAt);
      return timeDiff !== 0 ? timeDiff : a.id - b.id;
    }

    if (sortMode === 'pending_first') {
      const statusDiff = STATUS_SORT_PRIORITY[a.status] - STATUS_SORT_PRIORITY[b.status];
      if (statusDiff !== 0) return statusDiff;
    }

    const timeDiff = getTimestamp(b.createdAt) - getTimestamp(a.createdAt);
    return timeDiff !== 0 ? timeDiff : b.id - a.id;
  });
}

const VALID_DISTRICTS: readonly ReportDistrict[] = [...DAEJEON_DISTRICTS, '기타'];

function parseStatusParam(raw: string | null): ReportStatus | '' {
  if (!raw) return '';
  return REPORT_STATUSES.find((status) => status === raw) ?? '';
}

function parseTypeParam(raw: string | null): ReportType | '' {
  if (!raw) return '';
  return REPORT_TYPES.find((type) => type === raw) ?? '';
}

function parseDistrictParam(raw: string | null): ReportDistrict | '' {
  if (!raw) return '';
  return VALID_DISTRICTS.find((district) => district === raw) ?? '';
}

function parseSortParam(raw: string | null): SortMode {
  if (raw === 'oldest' || raw === 'pending_first' || raw === 'newest') {
    return raw;
  }
  return 'newest';
}

function formatFetchedTimeKst(date: Date): string {
  const parts = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '00';
  return `${get('hour')}:${get('minute')}:${get('second')}`;
}

export function AdminReportsPage() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [lastFetchedAt, setLastFetchedAt] = useState<string | null>(null);
  const statusFilter = parseStatusParam(searchParams.get('status'));
  const typeFilter = parseTypeParam(searchParams.get('type'));
  const districtFilter = parseDistrictParam(searchParams.get('district'));
  const sortMode = parseSortParam(searchParams.get('sort'));
  const urlQuery = searchParams.get('q') ?? '';
  const [searchQuery, setSearchQuery] = useState(urlQuery);
  const [showDetailFilters, setShowDetailFilters] = useState(false);
  const mountedRef = useRef(true);
  const isLoggedIn = getAdminDemoSession();

  const updateParam = useCallback(
    (key: 'status' | 'type' | 'district' | 'sort' | 'q', value: string) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          const shouldDelete = !value || (key === 'sort' && value === 'newest');
          if (shouldDelete) {
            next.delete(key);
          } else {
            next.set(key, value);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const handleSearchChange = useCallback(
    (nextValue: string) => {
      setSearchQuery(nextValue);
      updateParam('q', nextValue);
    },
    [updateParam],
  );

  const loadReports = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const data = await getReports();
      if (!mountedRef.current) return;
      setReports(data);
      setLastFetchedAt(formatFetchedTimeKst(new Date()));
    } catch (error) {
      if (!mountedRef.current) return;
      setErrorMessage(
        error instanceof Error ? error.message : '제보 목록을 불러오는 중 오류가 발생했습니다.',
      );
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!isLoggedIn) return;
    mountedRef.current = true;
    void loadReports();
    return () => {
      mountedRef.current = false;
    };
  }, [isLoggedIn, loadReports]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const overallSummary = useMemo(() => {
    const total = reports.length;
    let pending = 0;
    let inProgress = 0;
    let completed = 0;

    for (const report of reports) {
      if (report.status === '접수') pending += 1;
      else if (report.status === '처리중') inProgress += 1;
      else if (report.status === '완료') completed += 1;
    }

    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, pending, inProgress, completed, completionRate };
  }, [reports]);

  const districtBaseReports = useMemo(
    () =>
      reports.filter((report) => {
        if (statusFilter && report.status !== statusFilter) return false;
        if (typeFilter && report.type !== typeFilter) return false;
        if (!matchesSearchKeyword(report, normalizedQuery)) return false;
        return true;
      }),
    [reports, statusFilter, typeFilter, normalizedQuery],
  );

  const districtCounts = useMemo(() => {
    const counts: Record<ReportDistrict, number> = {
      서구: 0,
      유성구: 0,
      중구: 0,
      대덕구: 0,
      동구: 0,
      기타: 0,
    };
    for (const report of districtBaseReports) {
      counts[extractReportDistrict(report.address)] += 1;
    }
    return counts;
  }, [districtBaseReports]);

  const visibleDistricts = useMemo<ReportDistrict[]>(() => {
    const hasEtc =
      districtFilter === '기타' ||
      reports.some((report) => extractReportDistrict(report.address) === '기타');
    return hasEtc ? [...DAEJEON_DISTRICTS, '기타'] : [...DAEJEON_DISTRICTS];
  }, [reports, districtFilter]);

  const filteredReports = useMemo(() => {
    const matched = reports.filter((report) => {
      if (statusFilter && report.status !== statusFilter) return false;
      if (typeFilter && report.type !== typeFilter) return false;
      if (districtFilter && extractReportDistrict(report.address) !== districtFilter) return false;
      if (!matchesSearchKeyword(report, normalizedQuery)) return false;
      return true;
    });
    return sortReports(matched, sortMode);
  }, [reports, statusFilter, typeFilter, districtFilter, normalizedQuery, sortMode]);

  const orderedIds = useMemo(() => filteredReports.map((report) => report.id), [filteredReports]);
  const activeDetailFilterCount = (typeFilter ? 1 : 0) + (districtFilter ? 1 : 0);
  const hasAnyActiveFilter =
    Boolean(statusFilter) || Boolean(typeFilter) || Boolean(districtFilter) || Boolean(searchQuery);

  const handleToggleStatusCard = (target: ReportStatus | '') => {
    if (target === '') {
      updateParam('status', '');
      return;
    }
    updateParam('status', statusFilter === target ? '' : target);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('status');
        next.delete('type');
        next.delete('district');
        next.delete('q');
        return next;
      },
      { replace: true },
    );
  };

  if (!isLoggedIn) {
    const redirectState = isSuppressAdminReturnPath()
      ? undefined
      : { from: `${location.pathname}${location.search}` };
    return <Navigate to="/admin/login" replace state={redirectState} />;
  }

  const showInitialCardSkeleton = loading && reports.length === 0;

  return (
    <Stack spacing={2}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        useFlexGap
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'flex-end' } }}
      >
        <Box>
          <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', mb: 0.5 }}>
            <InboxOutlinedIcon sx={{ color: 'primary.main', fontSize: 26 }} />
            <Typography variant="h1" component="h1">
              제보 처리함
            </Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            상단 상태 카드를 눌러 빠르게 필터링하고, 행을 클릭해 처리 상태를 변경하세요.
          </Typography>
        </Box>

        <Stack
          direction="row"
          spacing={1.25}
          useFlexGap
          sx={{ alignItems: 'center', flexShrink: 0, alignSelf: { xs: 'flex-end', sm: 'flex-end' } }}
        >
          {lastFetchedAt && (
            <Typography variant="caption" color="text.secondary" className="tabular-nums">
              마지막 조회 {lastFetchedAt}
            </Typography>
          )}
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            disabled={loading}
            startIcon={<RefreshOutlinedIcon fontSize="small" />}
            onClick={() => void loadReports()}
            sx={{
              color: 'text.primary',
              borderColor: 'divider',
              bgcolor: 'background.paper',
              px: 1.5,
            }}
          >
            {loading ? '불러오는 중...' : '새로고침'}
          </Button>
        </Stack>
      </Stack>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr))' },
          gap: 1.5,
        }}
      >
        <Card
          sx={{
            borderWidth: statusFilter === '' ? 2 : 1,
            borderColor: statusFilter === '' ? 'primary.main' : 'divider',
            bgcolor: statusFilter === '' ? 'primary.light' : 'background.paper',
          }}
        >
          <CardActionArea
            aria-pressed={statusFilter === ''}
            onClick={() => handleToggleStatusCard('')}
            sx={{ height: '100%', textAlign: 'left' }}
          >
            <CardContent sx={{ px: 2, py: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography
                variant="caption"
                sx={{ fontWeight: 600, color: statusFilter === '' ? 'primary.dark' : 'text.secondary' }}
              >
                전체 제보
              </Typography>
              <Typography variant="h2" className="tabular-nums" sx={{ mt: 0.25, fontSize: '1.35rem' }}>
                {showInitialCardSkeleton ? <Skeleton width={48} /> : `${overallSummary.total}건`}
              </Typography>
            </CardContent>
          </CardActionArea>
        </Card>

        <Card
          sx={{
            borderWidth: statusFilter === '접수' ? 2 : 1,
            borderColor:
              statusFilter === '접수' ? REPORT_STATUS_STYLE['접수'].color : 'divider',
            bgcolor:
              statusFilter === '접수' ? REPORT_STATUS_STYLE['접수'].bg : 'background.paper',
          }}
        >
          <CardActionArea
            aria-pressed={statusFilter === '접수'}
            onClick={() => handleToggleStatusCard('접수')}
            sx={{ height: '100%', textAlign: 'left' }}
          >
            <CardContent sx={{ px: 2, py: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography
                variant="caption"
                sx={{
                  fontWeight: 600,
                  color:
                    statusFilter === '접수'
                      ? REPORT_STATUS_STYLE['접수'].color
                      : 'text.secondary',
                }}
              >
                미처리(접수)
              </Typography>
              <Typography
                variant="h2"
                className="tabular-nums"
                sx={{ mt: 0.25, fontSize: '1.35rem', color: '#B91C1C' }}
              >
                {showInitialCardSkeleton ? <Skeleton width={48} /> : `${overallSummary.pending}건`}
              </Typography>
            </CardContent>
          </CardActionArea>
        </Card>

        <Card
          sx={{
            borderWidth: statusFilter === '처리중' ? 2 : 1,
            borderColor:
              statusFilter === '처리중' ? REPORT_STATUS_STYLE['처리중'].color : 'divider',
            bgcolor:
              statusFilter === '처리중' ? REPORT_STATUS_STYLE['처리중'].bg : 'background.paper',
          }}
        >
          <CardActionArea
            aria-pressed={statusFilter === '처리중'}
            onClick={() => handleToggleStatusCard('처리중')}
            sx={{ height: '100%', textAlign: 'left' }}
          >
            <CardContent sx={{ px: 2, py: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography
                variant="caption"
                sx={{
                  fontWeight: 600,
                  color:
                    statusFilter === '처리중'
                      ? REPORT_STATUS_STYLE['처리중'].color
                      : 'text.secondary',
                }}
              >
                처리중
              </Typography>
              <Typography
                variant="h2"
                className="tabular-nums"
                sx={{ mt: 0.25, fontSize: '1.35rem', color: '#1D4ED8' }}
              >
                {showInitialCardSkeleton ? <Skeleton width={48} /> : `${overallSummary.inProgress}건`}
              </Typography>
            </CardContent>
          </CardActionArea>
        </Card>

        <Card
          sx={{
            borderWidth: statusFilter === '완료' ? 2 : 1,
            borderColor: statusFilter === '완료' ? 'primary.main' : 'divider',
            bgcolor: statusFilter === '완료' ? 'primary.light' : 'background.paper',
          }}
        >
          <CardActionArea
            aria-pressed={statusFilter === '완료'}
            onClick={() => handleToggleStatusCard('완료')}
            sx={{ height: '100%', textAlign: 'left' }}
          >
            <CardContent sx={{ px: 2, py: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Stack
                direction="row"
                useFlexGap
                sx={{ justifyContent: 'space-between', alignItems: 'baseline', gap: 1 }}
              >
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 600,
                    color: statusFilter === '완료' ? 'primary.dark' : 'text.secondary',
                  }}
                >
                  완료 · 완료율
                </Typography>
                <Typography
                  variant="caption"
                  className="tabular-nums"
                  sx={{ fontWeight: 700, color: 'primary.dark' }}
                >
                  {showInitialCardSkeleton ? <Skeleton width={32} /> : `${overallSummary.completionRate}%`}
                </Typography>
              </Stack>
              <Typography
                variant="h2"
                className="tabular-nums"
                sx={{ mt: 0.25, fontSize: '1.35rem', color: 'primary.dark' }}
              >
                {showInitialCardSkeleton ? <Skeleton width={48} /> : `${overallSummary.completed}건`}
              </Typography>
              <LinearProgress
                variant="determinate"
                value={overallSummary.completionRate}
                aria-label="전체 제보 처리 완료율"
                sx={{
                  mt: 0.75,
                  height: 5,
                  borderRadius: 999,
                  bgcolor: statusFilter === '완료' ? '#D1FAE5' : '#E2E8F0',
                  '& .MuiLinearProgress-bar': {
                    borderRadius: 999,
                    bgcolor: 'primary.main',
                  },
                }}
              />
            </CardContent>
          </CardActionArea>
        </Card>
      </Box>

      <Card>
        <CardContent sx={{ p: { xs: 1.5, sm: 2 }, '&:last-child': { pb: { xs: 1.5, sm: 2 } } }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.25}
            useFlexGap
            sx={{ alignItems: { xs: 'stretch', sm: 'center' } }}
          >
            <TextField
              size="small"
              fullWidth
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="주소·내용·#번호 검색"
              aria-label="제보 검색"
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchOutlinedIcon sx={{ fontSize: 20, color: 'text.secondary' }} />
                    </InputAdornment>
                  ),
                  endAdornment: searchQuery ? (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        aria-label="검색어 지우기"
                        onClick={() => handleSearchChange('')}
                      >
                        <CloseOutlinedIcon sx={{ fontSize: 18 }} />
                      </IconButton>
                    </InputAdornment>
                  ) : undefined,
                },
              }}
              sx={{
                flex: 1,
                '& .MuiOutlinedInput-root': {
                  bgcolor: '#F8FAFC',
                  borderRadius: 2,
                },
              }}
            />

            <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexShrink: 0 }}>
              <Select
                size="small"
                value={sortMode}
                onChange={(e) => updateParam('sort', e.target.value as SortMode)}
                inputProps={{ 'aria-label': '제보 정렬 기준' }}
                sx={{
                  minWidth: 132,
                  flex: { xs: 1, sm: 'initial' },
                  bgcolor: '#F8FAFC',
                  borderRadius: 2,
                  fontSize: '0.875rem',
                  fontWeight: 600,
                }}
              >
                {SORT_OPTIONS.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </Select>

              <Button
                size="small"
                variant={showDetailFilters || activeDetailFilterCount > 0 ? 'contained' : 'outlined'}
                color={showDetailFilters || activeDetailFilterCount > 0 ? 'primary' : 'inherit'}
                startIcon={<FilterListOutlinedIcon />}
                endIcon={showDetailFilters ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                aria-expanded={showDetailFilters}
                onClick={() => setShowDetailFilters((prev) => !prev)}
                sx={{
                  px: 1.5,
                  minHeight: 40,
                  flexShrink: 0,
                  fontWeight: 600,
                  color:
                    showDetailFilters || activeDetailFilterCount > 0
                      ? 'primary.contrastText'
                      : 'text.primary',
                  borderColor:
                    showDetailFilters || activeDetailFilterCount > 0 ? 'primary.main' : 'divider',
                  bgcolor:
                    showDetailFilters || activeDetailFilterCount > 0 ? 'primary.main' : '#F8FAFC',
                  '&:hover': {
                    bgcolor:
                      showDetailFilters || activeDetailFilterCount > 0 ? 'primary.dark' : '#F1F5F9',
                  },
                }}
              >
                상세 필터
                {activeDetailFilterCount > 0 ? (
                  <Box component="span" className="tabular-nums" sx={{ ml: 0.5 }}>
                    ({activeDetailFilterCount})
                  </Box>
                ) : null}
              </Button>
            </Stack>
          </Stack>

          <Collapse in={showDetailFilters}>
            <Divider sx={{ my: 2 }} />
            <Stack spacing={2}>
              <Stack spacing={1}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                  제보 유형 필터
                </Typography>
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  <Chip
                    clickable
                    size="small"
                    label="전체"
                    onClick={() => updateParam('type', '')}
                    sx={{
                      fontWeight: 600,
                      bgcolor: typeFilter === '' ? '#0F172A' : '#F8FAFC',
                      color: typeFilter === '' ? '#FFFFFF' : 'text.secondary',
                      border: '1px solid',
                      borderColor: typeFilter === '' ? '#0F172A' : 'divider',
                      '&:hover': {
                        bgcolor: typeFilter === '' ? '#1E293B' : '#F1F5F9',
                      },
                    }}
                  />
                  {REPORT_TYPES.map((type) => {
                    const selected = typeFilter === type;
                    return (
                      <Chip
                        key={type}
                        clickable
                        size="small"
                        label={type}
                        onClick={() => updateParam('type', selected ? '' : type)}
                        sx={{
                          fontWeight: 600,
                          bgcolor: selected ? 'secondary.main' : '#F8FAFC',
                          color: selected ? '#FFFFFF' : 'text.secondary',
                          border: '1px solid',
                          borderColor: selected ? 'secondary.main' : 'divider',
                          '&:hover': {
                            bgcolor: selected ? 'secondary.dark' : '#F1F5F9',
                          },
                        }}
                      />
                    );
                  })}
                </Stack>
              </Stack>

              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1.5}
                useFlexGap
                sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'flex-end' } }}
              >
                <Stack spacing={1} sx={{ flex: 1 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                    자치구 빠른 필터
                  </Typography>
                  <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    <Chip
                      clickable
                      size="small"
                      label={
                        <Box component="span" className="tabular-nums">
                          전체 {districtBaseReports.length}
                        </Box>
                      }
                      onClick={() => updateParam('district', '')}
                      sx={{
                        fontWeight: 600,
                        bgcolor: districtFilter === '' ? 'primary.main' : '#F8FAFC',
                        color: districtFilter === '' ? 'primary.contrastText' : 'text.secondary',
                        border: '1px solid',
                        borderColor: districtFilter === '' ? 'primary.main' : 'divider',
                        '&:hover': {
                          bgcolor: districtFilter === '' ? 'primary.dark' : '#F1F5F9',
                        },
                      }}
                    />
                    {visibleDistricts.map((district) => {
                      const selected = districtFilter === district;
                      return (
                        <Chip
                          key={district}
                          clickable
                          size="small"
                          label={
                            <Box component="span" className="tabular-nums">
                              {district} {districtCounts[district]}
                            </Box>
                          }
                          onClick={() => updateParam('district', selected ? '' : district)}
                          sx={{
                            fontWeight: 600,
                            bgcolor: selected ? 'primary.light' : '#F8FAFC',
                            color: selected ? 'primary.dark' : 'text.secondary',
                            border: '1px solid',
                            borderColor: selected ? 'primary.main' : 'divider',
                            '&:hover': {
                              bgcolor: selected ? 'primary.light' : '#F1F5F9',
                            },
                          }}
                        />
                      );
                    })}
                  </Stack>
                </Stack>

                <Button
                  size="small"
                  variant="text"
                  color="inherit"
                  disabled={!hasAnyActiveFilter}
                  startIcon={<RestartAltOutlinedIcon />}
                  onClick={handleResetFilters}
                  sx={{ color: 'text.secondary', flexShrink: 0 }}
                >
                  필터 초기화
                </Button>
              </Stack>
            </Stack>
          </Collapse>
        </CardContent>
      </Card>

      {errorMessage && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void loadReports()}>
              다시 시도
            </Button>
          }
        >
          {errorMessage}
        </Alert>
      )}

      <Card>
        {loading ? (
          <List disablePadding aria-label="제보 목록 불러오는 중">
            {[0, 1, 2, 3].map((rowIdx) => (
              <Box key={rowIdx}>
                {rowIdx > 0 && <Divider />}
                <Box
                  sx={{
                    px: { xs: 2, sm: 3 },
                    py: 2,
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    alignItems: { xs: 'stretch', sm: 'center' },
                    justifyContent: 'space-between',
                    gap: 1.5,
                  }}
                >
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', mb: 1 }}>
                      <Skeleton variant="text" width={28} height={20} />
                      <Skeleton variant="rounded" width={54} height={22} />
                      <Skeleton variant="text" width="42%" height={20} />
                    </Stack>
                    <Skeleton variant="text" width="76%" height={20} />
                  </Box>
                  <Stack
                    direction="row"
                    spacing={1.25}
                    useFlexGap
                    sx={{
                      alignItems: 'center',
                      justifyContent: { xs: 'space-between', sm: 'flex-end' },
                      flexShrink: 0,
                    }}
                  >
                    <Skeleton variant="text" width={104} height={18} />
                    <Skeleton variant="rounded" width={48} height={24} />
                  </Stack>
                </Box>
              </Box>
            ))}
          </List>
        ) : errorMessage && reports.length === 0 ? (
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <Stack spacing={2} sx={{ alignItems: 'center' }}>
              <Typography variant="body1" sx={{ fontWeight: 600 }}>
                제보 목록을 불러오지 못했습니다.
              </Typography>
              <Typography variant="body2" color="text.secondary">
                서버 연결 상태를 확인한 뒤 다시 시도해 주세요.
              </Typography>
              <Button variant="outlined" color="primary" onClick={() => void loadReports()}>
                다시 시도
              </Button>
            </Stack>
          </CardContent>
        ) : filteredReports.length === 0 ? (
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <Stack spacing={2} sx={{ alignItems: 'center' }}>
              <Typography variant="body1" sx={{ fontWeight: 600 }}>
                선택한 조건에 해당하는 제보가 없습니다.
              </Typography>
              <Typography variant="body2" color="text.secondary">
                상태·유형·자치구 필터나 검색어를 초기화하면 전체 제보 목록을 확인할 수 있습니다.
              </Typography>
              <Button
                variant="outlined"
                color="primary"
                startIcon={<RestartAltOutlinedIcon />}
                onClick={handleResetFilters}
              >
                필터 초기화
              </Button>
            </Stack>
          </CardContent>
        ) : (
          <List disablePadding>
            {filteredReports.map((report, index) => {
              const statusStyle = REPORT_STATUS_STYLE[report.status];
              const typeStyle = REPORT_TYPE_STYLE[report.type];
              return (
                <Box key={report.id}>
                  {index > 0 && <Divider />}
                  <ListItemButton
                    component={RouterLink}
                    to={`/admin/reports/${report.id}`}
                    state={{ orderedIds, listSearch: location.search }}
                    sx={{
                      px: { xs: 2, sm: 3 },
                      py: 2,
                      display: 'flex',
                      flexDirection: { xs: 'column', sm: 'row' },
                      alignItems: { xs: 'stretch', sm: 'center' },
                      justifyContent: 'space-between',
                      gap: 1.5,
                      '&:hover': { bgcolor: '#F8FAFC' },
                    }}
                  >
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Stack
                        direction="row"
                        spacing={1}
                        useFlexGap
                        sx={{ alignItems: 'center', flexWrap: 'wrap', mb: 0.75 }}
                      >
                        <Typography
                          variant="body2"
                          className="tabular-nums"
                          sx={{ fontWeight: 700, color: 'text.secondary' }}
                        >
                          #{report.id}
                        </Typography>
                        <Chip
                          label={report.type}
                          size="small"
                          sx={{
                            height: 22,
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            bgcolor: typeStyle.bg,
                            color: typeStyle.color,
                          }}
                        />
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: 600,
                            color: 'text.primary',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {report.address}
                        </Typography>
                      </Stack>

                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {report.content}
                      </Typography>
                    </Box>

                    <Stack
                      direction="row"
                      spacing={1.25}
                      useFlexGap
                      sx={{
                        alignItems: 'center',
                        justifyContent: { xs: 'space-between', sm: 'flex-end' },
                        flexShrink: 0,
                      }}
                    >
                      <Typography variant="caption" color="text.secondary" className="tabular-nums">
                        {formatReportDateKst(report.createdAt)}
                      </Typography>
                      <Chip
                        label={report.status}
                        size="small"
                        sx={{
                          height: 24,
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          bgcolor: statusStyle.bg,
                          color: statusStyle.color,
                          border: '1px solid',
                          borderColor: statusStyle.border,
                        }}
                      />
                      <ChevronRightIcon
                        sx={{ color: 'text.secondary', fontSize: 20, display: { xs: 'none', sm: 'block' } }}
                      />
                    </Stack>
                  </ListItemButton>
                </Box>
              );
            })}
          </List>
        )}
      </Card>
    </Stack>
  );
}
