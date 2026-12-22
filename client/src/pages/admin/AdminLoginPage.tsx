import { useEffect, useState, type FormEvent } from 'react';
import AutoFixHighOutlinedIcon from '@mui/icons-material/AutoFixHighOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  getAdminDemoSession,
  resetSuppressAdminReturnPath,
  setAdminDemoSession,
} from '../../mock/reports';

// 백엔드 인증 API 확정 시 상수 검증을 실제 POST /api/admin/login 호출로 1줄 교체 가능
const DEMO_ADMIN_ID = 'admin@bunrion.kr';
const DEMO_ADMIN_PW = 'bunrion1234';

function parseRedirectTarget(state: unknown): string {
  if (!state || typeof state !== 'object') return '/admin/reports';
  const raw = (state as { from?: unknown }).from;
  if (typeof raw === 'string' && raw.startsWith('/admin/reports')) {
    return raw;
  }
  return '/admin/reports';
}

export function AdminLoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const redirectTarget = parseRedirectTarget(location.state);
  const [adminId, setAdminId] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const isAlreadyLoggedIn = getAdminDemoSession();

  useEffect(() => {
    resetSuppressAdminReturnPath();
  }, []);

  if (isAlreadyLoggedIn) {
    return <Navigate to={redirectTarget} replace />;
  }

  const handleDemoFill = () => {
    setAdminId(DEMO_ADMIN_ID);
    setPassword(DEMO_ADMIN_PW);
    setErrorMessage('');
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedId = adminId.trim();

    if (!trimmedId || !password) {
      setErrorMessage('아이디와 비밀번호를 모두 입력해 주세요.');
      return;
    }

    if (trimmedId !== DEMO_ADMIN_ID || password !== DEMO_ADMIN_PW) {
      setErrorMessage('담당자 계정 정보가 일치하지 않습니다. 하단의 시연용 계정 채우기를 이용해 보세요.');
      return;
    }

    setAdminDemoSession(true);
    navigate(redirectTarget, { replace: true });
  };

  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        pt: { xs: 1, sm: 3 },
      }}
    >
      <Card sx={{ width: '100%', maxWidth: 440 }}>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Stack spacing={3}>
            <Stack spacing={1.25} sx={{ alignItems: 'flex-start' }}>
              <Chip
                icon={<LockOutlinedIcon sx={{ fontSize: 16 }} />}
                label="구청 담당자 전용"
                size="small"
                sx={{
                  bgcolor: '#EFF6FF',
                  color: 'secondary.main',
                  fontWeight: 600,
                  '& .MuiChip-icon': { color: 'secondary.main' },
                }}
              />
              <Typography variant="h1" component="h1">
                담당자 로그인
              </Typography>
              <Typography variant="body2" color="text.secondary">
                접수된 동네 분리배출 불편 제보를 확인하고 처리 상태를 관리하는 실무 인박스입니다.
              </Typography>
            </Stack>

            {errorMessage && <Alert severity="error">{errorMessage}</Alert>}

            <Box component="form" onSubmit={handleSubmit} noValidate>
              <Stack spacing={2}>
                <TextField
                  label="담당자 아이디 (이메일)"
                  type="email"
                  value={adminId}
                  onChange={(e) => {
                    setAdminId(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  placeholder={DEMO_ADMIN_ID}
                  fullWidth
                  autoComplete="username"
                />
                <TextField
                  label="비밀번호"
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  placeholder="비밀번호 입력"
                  fullWidth
                  autoComplete="current-password"
                />
                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  size="large"
                  fullWidth
                  sx={{ py: 1.25 }}
                >
                  제보 관리 시작하기
                </Button>
              </Stack>
            </Box>

            <Divider />

            <Stack spacing={1}>
              <Button
                type="button"
                variant="outlined"
                color="secondary"
                size="medium"
                startIcon={<AutoFixHighOutlinedIcon />}
                onClick={handleDemoFill}
                fullWidth
              >
                발표·시연용 데모 계정 자동 입력
              </Button>
              <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>
                시연 계정: {DEMO_ADMIN_ID} / {DEMO_ADMIN_PW}
              </Typography>
            </Stack>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
