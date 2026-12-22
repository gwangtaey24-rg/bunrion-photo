// 주민 로그인 (/login) · 회원가입 (/signup)
// 로그인은 선택이다. 로그인하고 제보하면 '내 제보 현황'에서 내 제보를 모아 볼 수 있다.
// 성공하면 ?next= 주소(없으면 /my-report)로 이동한다.

import AutoFixHighOutlinedIcon from '@mui/icons-material/AutoFixHighOutlined';
import { Alert, Box, Button, Card, CardContent, Divider, Link, Stack, TextField, Typography } from '@mui/material';
import { useState, type FormEvent } from 'react';
import { Link as RouterLink, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useCitizenUser } from './citizenAuth';
import { errorMessage, login, signup } from './mock';

// 발표·시연용 주민 계정 (서버 store/demoCitizen.ts와 같은 값). 담당자 로그인의 데모 계정과 같은 방식이다.
const DEMO_CITIZEN_EMAIL = 'citizen@bunrion.kr';
const DEMO_CITIZEN_PW = 'bunrion1234';

/** 다른 사이트로 튕겨 나가지 않게, 우리 사이트 안의 주소만 허용한다 */
function safeNext(raw: string | null): string {
  return raw && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/my-report';
}

export function CitizenAuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const isSignup = mode === 'signup';
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get('next'));
  const user = useCitizenUser();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user && !submitting) return <Navigate to={next} replace />;

  const passwordShort = isSignup && password.length > 0 && password.length < 8;
  const canSubmit =
    email.trim() !== '' && password !== '' && !passwordShort && (!isSignup || name.trim() !== '') && !submitting;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      if (isSignup) await signup({ name: name.trim(), email: email.trim(), password });
      else await login({ email: email.trim(), password });
      navigate(next, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setSubmitting(false);
    }
  };

  const handleDemoFill = () => {
    setEmail(DEMO_CITIZEN_EMAIL);
    setPassword(DEMO_CITIZEN_PW);
    setError(null);
  };

  const otherMode = isSignup ? '/login' : '/signup';
  const otherLink = `${otherMode}${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`;

  return (
    <Box sx={{ maxWidth: 440, mx: 'auto' }}>
      <Card>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Typography variant="h1" gutterBottom>
            {isSignup ? '회원가입' : '로그인'}
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            {isSignup
              ? '가입하고 제보하면 내 제보를 한곳에서 모아 볼 수 있어요.'
              : '로그인하면 내가 낸 제보의 처리 상태를 한눈에 볼 수 있어요.'}
          </Typography>

          <Stack component="form" spacing={2} onSubmit={handleSubmit} noValidate>
            {isSignup && (
              <TextField
                label="이름"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="nickname"
                slotProps={{ htmlInput: { maxLength: 20 } }}
                required
                fullWidth
              />
            )}
            <TextField
              label="이메일"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              fullWidth
            />
            <TextField
              label="비밀번호"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              error={passwordShort}
              helperText={isSignup ? (passwordShort ? '8자 이상 입력해 주세요.' : '8자 이상') : ' '}
              required
              fullWidth
            />

            {error && <Alert severity="error">{error}</Alert>}

            <Button type="submit" variant="contained" size="large" disabled={!canSubmit}>
              {submitting ? '잠시만요…' : isSignup ? '가입하기' : '로그인'}
            </Button>
          </Stack>

          <Typography variant="body2" color="text.secondary" sx={{ mt: 3, textAlign: 'center' }}>
            {isSignup ? '이미 회원이신가요? ' : '아직 회원이 아니신가요? '}
            <Link component={RouterLink} to={otherLink} sx={{ fontWeight: 600 }}>
              {isSignup ? '로그인' : '회원가입'}
            </Link>
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1, textAlign: 'center' }}>
            로그인하지 않아도 제보할 수 있어요.
          </Typography>

          {!isSignup && (
            <>
              <Divider sx={{ my: 3 }} />
              <Stack spacing={1}>
                <Button
                  type="button"
                  variant="outlined"
                  startIcon={<AutoFixHighOutlinedIcon />}
                  onClick={handleDemoFill}
                  fullWidth
                >
                  발표·시연용 데모 계정 자동 입력
                </Button>
                <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>
                  시연 계정: {DEMO_CITIZEN_EMAIL} / {DEMO_CITIZEN_PW}
                </Typography>
              </Stack>
            </>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
