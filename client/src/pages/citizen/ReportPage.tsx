// 화면 3 · 제보하기 (/report)
// 배치: 종류 → 내용 → 주소 → 제출. 제출 후 제보 번호를 크게 표시 (docs/design-guide.md 5장)

import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Link,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState, type FormEvent } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { REPORT_TYPES, type Report, type ReportType } from '../../../../shared/types';
import { useCitizenUser } from './citizenAuth';
import { createReport, errorMessage } from './mock';
import { ReportPhotoField } from './ReportPhotoField';

export function ReportPage() {
  const [type, setType] = useState<ReportType>('무단투기');
  const [content, setContent] = useState('');
  const [address, setAddress] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [touched, setTouched] = useState({ content: false, address: false });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Report | null>(null);
  const user = useCitizenUser();

  // 서버가 공백만 있는 값도 거부하므로 화면에서도 trim 기준으로 막는다 (shared/API.md 3번).
  const contentEmpty = content.trim().length === 0;
  const addressEmpty = address.trim().length === 0;
  const canSubmit = !contentEmpty && !addressEmpty && !submitting;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setTouched({ content: true, address: true });
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      setCreated(
        await createReport({
          type,
          content: content.trim(),
          address: address.trim(),
          ...(photos.length > 0 && { photos }),
        }),
      );
    } catch (err) {
      setError(errorMessage(err)); // 서버 오류 문구를 그대로 보여 준다
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setType('무단투기');
    setContent('');
    setAddress('');
    setPhotos([]);
    setTouched({ content: false, address: false });
    setError(null);
    setCreated(null);
  };

  if (created) {
    return (
      <Card>
        <CardContent sx={{ p: { xs: 3, sm: 5 }, textAlign: 'center' }}>
          <CheckCircleRoundedIcon sx={{ color: 'primary.main', fontSize: 56, mb: 1 }} />
          <Typography variant="h1" gutterBottom>
            제보가 접수됐어요
          </Typography>
          <Typography color="text.secondary">
            처리 상태를 확인할 때 아래 번호가 필요해요. 꼭 기억해 두세요.
          </Typography>

          <Box
            sx={{
              my: 3,
              mx: 'auto',
              maxWidth: 240,
              py: 2,
              borderRadius: 2,
              bgcolor: 'primary.light',
            }}
          >
            <Typography variant="body2" sx={{ color: 'primary.dark' }}>
              제보 번호
            </Typography>
            <Typography sx={{ fontSize: '2.5rem', fontWeight: 700, color: 'primary.dark', lineHeight: 1.2 }}>
              {created.id}
            </Typography>
          </Box>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ justifyContent: 'center' }}>
            <Button component={RouterLink} to={`/my-report?id=${created.id}`} variant="contained">
              처리 상태 보기
            </Button>
            <Button variant="outlined" onClick={reset}>
              새 제보 작성
            </Button>
          </Stack>
        </CardContent>
      </Card>
    );
  }

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h1" gutterBottom>
          제보하기
        </Typography>
        <Typography color="text.secondary">
          무단투기, 오배출, 수거누락처럼 동네에서 본 쓰레기 문제를 알려 주세요. 구청 담당자에게 바로 전달돼요.
        </Typography>
      </Box>

      <Card>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Stack component="form" spacing={2.5} onSubmit={handleSubmit} noValidate>
            <TextField
              select
              label="종류"
              value={type}
              onChange={(e) => setType(e.target.value as ReportType)}
              fullWidth
            >
              {REPORT_TYPES.map((option) => (
                <MenuItem key={option} value={option}>
                  {option}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              label="내용"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, content: true }))}
              placeholder="어떤 상황인지 적어 주세요."
              multiline
              minRows={4}
              required
              fullWidth
              error={touched.content && contentEmpty}
              helperText={touched.content && contentEmpty ? '신고 내용을 입력해 주세요.' : ' '}
            />

            <TextField
              label="주소"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, address: true }))}
              placeholder="예: 대전 서구 둔산동 123"
              required
              fullWidth
              error={touched.address && addressEmpty}
              helperText={touched.address && addressEmpty ? '주소를 입력해 주세요.' : ' '}
            />

            <ReportPhotoField photos={photos} onChange={setPhotos} disabled={submitting} />

            {error && <Alert severity="error">{error}</Alert>}

            <Typography variant="body2" color="text.secondary">
              {user ? (
                <>{user.name}님의 제보로 저장돼요. '내 제보 현황'에서 모아 볼 수 있어요.</>
              ) : (
                <>
                  <Link component={RouterLink} to="/login?next=/report" sx={{ fontWeight: 600 }}>
                    로그인
                  </Link>
                  하고 제보하면 번호를 몰라도 내 제보를 모아 볼 수 있어요. (로그인은 선택)
                </>
              )}
            </Typography>

            <Button type="submit" variant="contained" size="large" disabled={!canSubmit}>
              {submitting ? '제출 중…' : '제보 제출'}
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  );
}
