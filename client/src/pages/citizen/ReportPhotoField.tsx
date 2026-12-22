// 제보 사진 올리기 (사진 찍기 / 앨범에서 고르기)
//
// - 휴대폰에서 '사진 찍기'를 누르면 카메라가 바로 열린다 (input capture).
// - 고른 사진은 화면에서 긴 변 1280px, JPEG로 줄여서 data URL 문자열로 만든다.
//   서버는 JSON으로 받으므로 원본(수 MB)을 그대로 보내지 않는다.
// - 사진 목록은 ReportPage가 가지고 있다가 제보를 낼 때 photos 로 함께 보낸다.
// - 사업계획/디자인 가이드(9장)에는 없던 기능이라 PR에서 팀 확인이 필요하다.

import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined';
import PhotoLibraryOutlinedIcon from '@mui/icons-material/PhotoLibraryOutlined';
import { Alert, Box, Button, CircularProgress, IconButton, Stack, Typography } from '@mui/material';
import { useRef, useState, type ChangeEvent } from 'react';

const MAX_PHOTOS = 3;
const MAX_SIZE_MB = 20; // 줄이기 전 원본 한 장의 한도
const MAX_SIDE = 1280; // 줄인 사진의 긴 변 (px)
const JPEG_QUALITY = 0.8;

/** 사진 파일을 긴 변 MAX_SIDE 이하의 JPEG data URL로 줄인다 */
async function shrinkPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas를 쓸 수 없어요.');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', JPEG_QUALITY);
}

type Props = {
  photos: string[];
  onChange: (photos: string[]) => void;
  disabled?: boolean;
};

export function ReportPhotoField({ photos, onChange, disabled = false }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const cameraInput = useRef<HTMLInputElement>(null);
  const albumInput = useRef<HTMLInputElement>(null);

  const addFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ''; // 같은 사진을 다시 골라도 onChange가 동작하도록 비운다
    if (files.length === 0) return;

    const room = MAX_PHOTOS - photos.length;
    const images = files.filter((f) => f.type.startsWith('image/'));
    const small = images.filter((f) => f.size <= MAX_SIZE_MB * 1024 * 1024);
    const accepted = small.slice(0, Math.max(0, room));

    let message: string | null = null;
    if (images.length < files.length) message = '사진 파일만 올릴 수 있어요.';
    else if (small.length < images.length) message = `사진 한 장은 ${MAX_SIZE_MB}MB 이하만 올릴 수 있어요.`;
    else if (accepted.length < small.length) message = `사진은 최대 ${MAX_PHOTOS}장까지 올릴 수 있어요.`;

    setProcessing(true);
    const shrunk: string[] = [];
    for (const file of accepted) {
      try {
        shrunk.push(await shrinkPhoto(file));
      } catch {
        message = '읽을 수 없는 사진이 있어요. 다른 사진을 골라 주세요.';
      }
    }
    setProcessing(false);
    setError(message);
    if (shrunk.length > 0) onChange([...photos, ...shrunk]);
  };

  const remove = (index: number) => {
    onChange(photos.filter((_, i) => i !== index));
    setError(null);
  };

  const full = photos.length >= MAX_PHOTOS;
  const buttonsDisabled = full || processing || disabled;

  return (
    <Box>
      <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
        사진 (선택, 최대 {MAX_PHOTOS}장)
      </Typography>

      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <Button
          variant="outlined"
          startIcon={<PhotoCameraOutlinedIcon />}
          onClick={() => cameraInput.current?.click()}
          disabled={buttonsDisabled}
        >
          사진 찍기
        </Button>
        <Button
          variant="outlined"
          startIcon={<PhotoLibraryOutlinedIcon />}
          onClick={() => albumInput.current?.click()}
          disabled={buttonsDisabled}
        >
          앨범에서 고르기
        </Button>
        {processing && <CircularProgress size={20} aria-label="사진 준비 중" />}
      </Stack>

      {/* capture: 휴대폰에서는 뒤쪽 카메라가 바로 열린다. PC에서는 파일 선택 창이 열린다. */}
      <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={addFiles} />
      <input ref={albumInput} type="file" accept="image/*" multiple hidden onChange={addFiles} />

      {photos.length > 0 && (
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', mt: 1.5 }}>
          {photos.map((url, index) => (
            <Box
              key={`${index}-${url.length}`}
              sx={{
                position: 'relative',
                width: 96,
                height: 96,
                borderRadius: 2,
                overflow: 'hidden',
                border: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Box
                component="img"
                src={url}
                alt={`첨부 사진 ${index + 1}`}
                sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
              <IconButton
                size="small"
                aria-label={`첨부 사진 ${index + 1} 삭제`}
                onClick={() => remove(index)}
                disabled={disabled}
                sx={{
                  position: 'absolute',
                  top: 4,
                  right: 4,
                  p: 0.25,
                  bgcolor: 'rgba(15, 23, 42, 0.6)',
                  color: '#FFFFFF',
                  '&:hover': { bgcolor: 'rgba(15, 23, 42, 0.8)' },
                }}
              >
                <CloseRoundedIcon fontSize="small" />
              </IconButton>
            </Box>
          ))}
        </Stack>
      )}

      {error && (
        <Alert severity="warning" sx={{ mt: 1.5 }}>
          {error}
        </Alert>
      )}

      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
        사진은 제보와 함께 담당자에게 전달돼요. 얼굴이나 차량 번호가 찍히지 않게 주의해 주세요.
      </Typography>
    </Box>
  );
}

/** 제보 사진을 작게 나열해 보여 준다 (내 제보 현황 · 담당자 상세에서 사용) */
export function ReportPhotos({ photos }: { photos: string[] }) {
  return (
    <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
      {photos.map((url, index) => (
        <Box
          key={`${index}-${url.length}`}
          component="img"
          src={url}
          alt={`제보 사진 ${index + 1}`}
          sx={{
            width: 120,
            height: 120,
            objectFit: 'cover',
            borderRadius: 2,
            border: '1px solid',
            borderColor: 'divider',
            display: 'block',
          }}
        />
      ))}
    </Stack>
  );
}
