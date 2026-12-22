// 홈 화면 맨 위 '앱으로 설치' 안내
// - 안드로이드(크롬·삼성인터넷): 브라우저가 설치 가능하다고 알려 주면(beforeinstallprompt) [설치] 버튼을 보여 준다.
// - 아이폰(사파리): 설치 버튼을 만들 수 없어서 '공유 → 홈 화면에 추가' 방법을 글로 안내한다.
// - 이미 앱으로 열었거나, 사용자가 [닫기]를 누르면 보이지 않는다.

import CloseIcon from '@mui/icons-material/Close';
import InstallMobileOutlinedIcon from '@mui/icons-material/InstallMobileOutlined';
import { Box, Button, Card, CardContent, IconButton, Typography } from '@mui/material';
import { useEffect, useState } from 'react';

// 크롬이 주는 '설치 요청' 이벤트 (TypeScript 기본 타입에 없어서 직접 적는다)
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const DISMISS_KEY = 'bunrion_install_banner_closed';

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const isIos = () => /iPhone|iPad|iPod/i.test(navigator.userAgent);

export function InstallAppBanner() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [closed, setClosed] = useState(() => window.localStorage.getItem(DISMISS_KEY) === '1' || isStandalone());

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault(); // 브라우저 기본 안내 대신 우리 버튼으로 설치하게 한다
      setPromptEvent(e as InstallPromptEvent);
    };
    const onInstalled = () => setClosed(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const showIosGuide = isIos() && !promptEvent;
  if (closed || (!promptEvent && !showIosGuide)) return null;

  const close = () => {
    window.localStorage.setItem(DISMISS_KEY, '1');
    setClosed(true);
  };

  const install = async () => {
    if (!promptEvent) return;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    setPromptEvent(null);
    if (outcome === 'accepted') setClosed(true);
  };

  return (
    <Card sx={{ bgcolor: 'primary.light', borderColor: 'primary.main' }}>
      <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.5, '&:last-child': { pb: 1.5 } }}>
        <InstallMobileOutlinedIcon sx={{ color: 'primary.dark' }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 700, color: 'primary.dark' }}>분리온을 앱으로 설치하세요</Typography>
          <Typography variant="body2" color="text.secondary">
            {promptEvent
              ? '홈 화면에서 바로 열고, 사진 찍어 제보할 수 있어요.'
              : '사파리 아래쪽 공유 버튼 → "홈 화면에 추가"를 누르면 돼요.'}
          </Typography>
        </Box>
        {promptEvent && (
          <Button variant="contained" size="small" onClick={() => void install()} sx={{ flexShrink: 0 }}>
            설치
          </Button>
        )}
        <IconButton size="small" aria-label="설치 안내 닫기" onClick={close}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </CardContent>
    </Card>
  );
}
