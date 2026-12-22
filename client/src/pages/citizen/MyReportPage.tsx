// 화면 4 · 내 제보 (/my-report)
// 배치: 로그인했으면 '내 제보 처리함'(상태 카드 + 내 제보 목록) → 누른 제보의 결과 카드
//       로그인하지 않았으면 제보 번호 입력 + 조회 → 결과 카드 (docs/design-guide.md 5장)

import InboxOutlinedIcon from "@mui/icons-material/InboxOutlined";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Divider,
  LinearProgress,
  Link,
  List,
  ListItemButton,
  Skeleton,
  Stack,
  Step,
  StepLabel,
  Stepper,
  TextField,
  Typography,
} from "@mui/material";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import {
  REPORT_STATUSES,
  type Report,
  type ReportStatus,
} from "../../../../shared/types";
import { useCitizenUser, saveCitizenSession } from "./citizenAuth";
import { STATUS_STYLE, StatusChip } from "./citizenUi";
import { ApiError, errorMessage, getMyReports, getReport } from "./mock";
import { ReportPhotos } from "./ReportPhotoField";

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("ko-KR", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function MyReportPage() {
  const user = useCitizenUser();
  // 제보하기 화면에서 넘어오면 /my-report?id=7 처럼 번호가 붙어 있다.
  const [searchParams, setSearchParams] = useSearchParams();
  const idFromUrl = searchParams.get("id") ?? "";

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
      {user ? (
        <MyReportInbox
          userName={user.name}
          selectedId={idFromUrl}
          onSelect={(id) => setSearchParams({ id: String(id) })}
        />
      ) : (
        <>
          <Box>
            <Typography variant="h1" gutterBottom>
              내 제보 현황
            </Typography>
            <Typography color="text.secondary">
              제보할 때 받은 번호를 입력하면 지금 어디까지 처리됐는지 알려
              드려요.
            </Typography>
          </Box>
          <Alert
            severity="info"
            action={
              <Button
                component={RouterLink}
                to="/login?next=/my-report"
                color="inherit"
                size="small"
              >
                로그인
              </Button>
            }
          >
            로그인하면 번호를 몰라도 내 제보를 처리함에서 한눈에 볼 수 있어요.
          </Alert>
        </>
      )}

      {!user && (
        <Card>
          <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
            <Stack
              component="form"
              direction={{ xs: "column", sm: "row" }}
              spacing={1.5}
              onSubmit={handleSubmit}
              noValidate
            >
              <TextField
                label="제보 번호"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="예: 1"
                error={trimmed !== "" && !isValidInput}
                helperText={
                  trimmed !== "" && !isValidInput
                    ? "숫자만 입력해 주세요."
                    : " "
                }
                slotProps={{ htmlInput: { inputMode: "numeric" } }}
                sx={{ flex: 1 }}
              />
              <Button
                type="submit"
                variant="contained"
                size="large"
                disabled={!isValidInput || loading}
                sx={{ alignSelf: { sm: "flex-start" }, height: 56, px: 4 }}
              >
                {loading ? "조회 중…" : "조회"}
              </Button>
            </Stack>
          </CardContent>
        </Card>
      )}

      {error && (
        <Alert
          severity="error"
          action={
            <Button
              component={RouterLink}
              to="/report"
              color="inherit"
              size="small"
            >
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

type StatusFilter = ReportStatus | "";

/** 로그인한 주민의 '내 제보 처리함': 상태 카드(전체·접수·처리중·완료) + 제보 목록. 담당자 처리함과 같은 모양이다. */
function MyReportInbox({
  userName,
  selectedId,
  onSelect,
}: {
  userName: string;
  selectedId: string;
  onSelect: (id: number) => void;
}) {
  const [reports, setReports] = useState<Report[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    setError(null);
    getMyReports()
      .then((result) => {
        if (!ignore) setReports(result);
      })
      .catch((err: unknown) => {
        if (ignore) return;
        // 서버를 다시 켜면 로그인 정보가 사라진다 → 이 브라우저도 로그아웃 처리
        if (err instanceof ApiError && err.status === 401)
          saveCitizenSession(null);
        else setError(errorMessage(err));
      });
    return () => {
      ignore = true;
    };
  }, [selectedId, reloadKey]); // 상세를 열 때마다 목록 상태도 새로 고친다

  const counts = { 접수: 0, 처리중: 0, 완료: 0 } as Record<
    ReportStatus,
    number
  >;
  reports?.forEach((r) => (counts[r.status] += 1));
  const total = reports?.length ?? 0;
  const completionRate =
    total === 0 ? 0 : Math.round((counts["완료"] / total) * 100);
  const visible =
    reports?.filter((r) => filter === "" || r.status === filter) ?? [];
  const loading = reports === null && !error;

  const cards: Array<{
    key: StatusFilter;
    label: string;
    value: number;
    color: string;
    bg: string;
  }> = [
    {
      key: "",
      label: "전체 제보",
      value: total,
      color: "#0F172A",
      bg: "#ECFDF5",
    },
    ...REPORT_STATUSES.map((s) => ({
      key: s,
      label: s === "접수" ? "접수(대기)" : s,
      value: counts[s],
      color: STATUS_STYLE[s].color,
      bg: STATUS_STYLE[s].bg,
    })),
  ];

  return (
    <Stack spacing={2}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1.5}
        useFlexGap
        sx={{
          justifyContent: "space-between",
          alignItems: { xs: "flex-start", sm: "flex-end" },
        }}
      >
        <Box>
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            sx={{ alignItems: "center", mb: 0.5 }}
          >
            <InboxOutlinedIcon sx={{ color: "primary.main", fontSize: 26 }} />
            <Typography variant="h1">내 제보 처리함</Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {userName}님이 낸 제보가 어디까지 처리됐는지 한눈에 볼 수 있어요.
            상태 카드를 누르면 골라 볼 수 있어요.
          </Typography>
        </Box>
        <Button
          size="small"
          variant="outlined"
          color="inherit"
          disabled={loading}
          startIcon={<RefreshOutlinedIcon fontSize="small" />}
          onClick={() => setReloadKey((k) => k + 1)}
          sx={{
            color: "text.primary",
            borderColor: "divider",
            bgcolor: "background.paper",
            px: 1.5,
            flexShrink: 0,
            alignSelf: "flex-end",
          }}
        >
          새로고침
        </Button>
      </Stack>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "repeat(2, minmax(0, 1fr))",
            sm: "repeat(4, minmax(0, 1fr))",
          },
          gap: 1.5,
        }}
      >
        {cards.map((c) => {
          const active = filter === c.key;
          return (
            <Card
              key={c.label}
              sx={{
                borderWidth: active ? 2 : 1,
                borderColor: active
                  ? c.key === ""
                    ? "primary.main"
                    : c.color
                  : "divider",
                bgcolor: active ? c.bg : "background.paper",
              }}
            >
              <CardActionArea
                aria-pressed={active}
                onClick={() => setFilter(active && c.key !== "" ? "" : c.key)}
                sx={{ height: "100%", textAlign: "left" }}
              >
                <CardContent
                  sx={{ px: 2, py: 1.5, "&:last-child": { pb: 1.5 } }}
                >
                  <Stack
                    direction="row"
                    useFlexGap
                    sx={{
                      justifyContent: "space-between",
                      alignItems: "baseline",
                      gap: 1,
                    }}
                  >
                    <Typography
                      variant="caption"
                      sx={{
                        fontWeight: 600,
                        color: active ? c.color : "text.secondary",
                      }}
                    >
                      {c.label}
                    </Typography>
                    {c.key === "완료" && (
                      <Typography
                        variant="caption"
                        className="tabular-nums"
                        sx={{ fontWeight: 700, color: c.color }}
                      >
                        {loading ? "" : `${completionRate}%`}
                      </Typography>
                    )}
                  </Stack>
                  <Typography
                    variant="h2"
                    className="tabular-nums"
                    sx={{ mt: 0.25, fontSize: "1.35rem", color: c.color }}
                  >
                    {loading ? <Skeleton width={40} /> : `${c.value}건`}
                  </Typography>
                  {c.key === "완료" && (
                    <LinearProgress
                      variant="determinate"
                      value={completionRate}
                      aria-label="내 제보 처리 완료율"
                      sx={{
                        mt: 0.75,
                        height: 5,
                        borderRadius: 999,
                        bgcolor: "#E2E8F0",
                        "& .MuiLinearProgress-bar": {
                          borderRadius: 999,
                          bgcolor: "primary.main",
                        },
                      }}
                    />
                  )}
                </CardContent>
              </CardActionArea>
            </Card>
          );
        })}
      </Box>

      <Card component="section">
        <CardContent
          sx={{
            p: { xs: 1.5, sm: 2 },
            "&:last-child": { pb: { xs: 1.5, sm: 2 } },
          }}
        >
          {error && <Alert severity="error">{error}</Alert>}
          {loading && (
            <Typography color="text.secondary" sx={{ p: 1.5 }}>
              불러오는 중…
            </Typography>
          )}
          {reports && visible.length === 0 && (
            <Typography color="text.secondary" sx={{ p: 1.5 }}>
              {total === 0
                ? "아직 낸 제보가 없어요. "
                : `'${filter}' 상태인 제보가 없어요. `}
              {total === 0 && (
                <Link
                  component={RouterLink}
                  to="/report"
                  sx={{ fontWeight: 600 }}
                >
                  제보하러 가기
                </Link>
              )}
            </Typography>
          )}
          {visible.length > 0 && (
            <List disablePadding aria-label="내 제보 목록">
              {visible.map((r) => (
                <ListItemButton
                  key={r.id}
                  selected={String(r.id) === selectedId}
                  onClick={() => onSelect(r.id)}
                  sx={{ borderRadius: 2, gap: 1.5, alignItems: "center" }}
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
    </Stack>
  );
}

function ReportStatusCard({ report }: { report: Report }) {
  const activeStep = REPORT_STATUSES.indexOf(report.status);

  return (
    <Card component="section">
      <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
        <Stack spacing={3}>
          <Stack
            direction="row"
            spacing={1}
            sx={{ justifyContent: "space-between", alignItems: "center" }}
          >
            <Typography variant="h2" component="h2">
              제보 {report.id}번
            </Typography>
            <StatusChip status={report.status} size="medium" />
          </Stack>

          <Stepper
            activeStep={
              report.status === "완료" ? REPORT_STATUSES.length : activeStep
            }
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

          {report.photos && report.photos.length > 0 && (
            <ReportPhotos photos={report.photos} />
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <Stack direction="row" spacing={2}>
      <Typography
        component="dt"
        variant="body2"
        color="text.secondary"
        sx={{ width: 72, flexShrink: 0 }}
      >
        {label}
      </Typography>
      <Typography
        component="dd"
        variant="body2"
        sx={{ m: 0, whiteSpace: "pre-wrap", wordBreak: "break-word" }}
      >
        {value}
      </Typography>
    </Stack>
  );
}
