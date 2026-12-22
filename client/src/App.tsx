import { useEffect, useState } from 'react';
import AccountCircleOutlinedIcon from '@mui/icons-material/AccountCircleOutlined';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import MenuOutlinedIcon from '@mui/icons-material/MenuOutlined';
import {
  AppBar,
  Box,
  Button,
  Collapse,
  Container,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Toolbar,
  Typography,
} from '@mui/material';
import {
  Link as RouterLink,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import { BrandMark } from './components/BrandMark';
import {
  getAdminDemoSession,
  setAdminDemoSession,
  subscribeAdminAuthChange,
} from './mock/reports';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminReportDetailPage } from './pages/admin/AdminReportDetailPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { CitizenAuthPage } from './pages/citizen/CitizenAuthPage';
import { useCitizenUser } from './pages/citizen/citizenAuth';
import { HomePage } from './pages/citizen/HomePage';
import { ItemDetailPage } from './pages/citizen/ItemDetailPage';
import { logout as citizenLogout } from './pages/citizen/mock';
import { MyReportPage } from './pages/citizen/MyReportPage';
import { ReportPage } from './pages/citizen/ReportPage';
import { WasteTypeIcon } from './pages/citizen/WasteTypeIcon';
import { WasteTypeMenu } from './pages/citizen/WasteTypeMenu';
import { WASTE_TYPES, parseWasteType } from './pages/citizen/wasteTypes';

// '품목 검색'은 데스크톱에서 WasteTypeMenu, 모바일 Drawer에서 접이식 분류 메뉴로 제공한다.
const CITIZEN_NAV_ITEMS = [
  { label: '제보하기', to: '/report', isActive: (path: string) => path === '/report' },
  { label: '내 제보 현황', to: '/my-report', isActive: (path: string) => path === '/my-report' },
] as const;

export function App() {
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const isAdminActive = pathname.startsWith('/admin');
  const isItemSearchActive = pathname === '/' || pathname.startsWith('/items');
  const selectedWasteType = pathname === '/' ? parseWasteType(searchParams.get('type')) : null;

  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(() => getAdminDemoSession());
  const citizenUser = useCitizenUser();
  const isCitizenAuthActive = pathname === '/login' || pathname === '/signup';
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [mobileWasteOpen, setMobileWasteOpen] = useState(false);

  useEffect(() => {
    const syncAuth = () => {
      setIsAdminLoggedIn(getAdminDemoSession());
    };
    const unsubscribe = subscribeAdminAuthChange(syncAuth);
    window.addEventListener('storage', syncAuth);
    return () => {
      unsubscribe();
      window.removeEventListener('storage', syncAuth);
    };
  }, []);

  const closeMobileDrawer = () => {
    setMobileDrawerOpen(false);
    setMobileWasteOpen(false);
  };

  const handleMobileNavigate = (to: string) => {
    closeMobileDrawer();
    navigate(to);
  };

  const handleCitizenLogout = () => {
    closeMobileDrawer();
    void citizenLogout();
    navigate('/', { replace: true });
  };

  const handleAdminLogout = () => {
    setAdminDemoSession(false);
    closeMobileDrawer();
    navigate('/admin/login', { replace: true });
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      <AppBar position="sticky">
        <Container maxWidth="lg">
          <Toolbar disableGutters sx={{ minHeight: { xs: 56, sm: 64 }, justifyContent: 'space-between', gap: 2 }}>
            <Box
              component={RouterLink}
              to="/"
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1,
                textDecoration: 'none',
                color: 'text.primary',
                flexShrink: 0,
              }}
            >
              <BrandMark size={28} />
              <Typography variant="h6" component="span" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
                분리온(On)
              </Typography>
            </Box>

            <Stack
              direction="row"
              spacing={1}
              useFlexGap
              sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center' }}
            >
              <WasteTypeMenu />

              {CITIZEN_NAV_ITEMS.map((item) => {
                const active = item.isActive(pathname);
                return (
                  <Button
                    key={item.to}
                    component={RouterLink}
                    to={item.to}
                    size="small"
                    sx={{
                      px: 1.75,
                      py: 0.75,
                      color: active ? 'primary.dark' : 'text.secondary',
                      bgcolor: active ? 'primary.light' : 'transparent',
                      '&:hover': {
                        bgcolor: active ? 'primary.light' : '#F1F5F9',
                        color: active ? 'primary.dark' : 'text.primary',
                      },
                    }}
                  >
                    {item.label}
                  </Button>
                );
              })}

              {citizenUser ? (
                <>
                  <Typography
                    variant="body2"
                    sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, color: 'text.primary', fontWeight: 600, px: 1 }}
                  >
                    <AccountCircleOutlinedIcon fontSize="small" sx={{ color: 'primary.main' }} />
                    {citizenUser.name}님
                  </Typography>
                  <Button
                    size="small"
                    onClick={handleCitizenLogout}
                    sx={{ px: 1.25, py: 0.75, color: 'text.secondary', '&:hover': { bgcolor: '#F1F5F9', color: 'text.primary' } }}
                  >
                    로그아웃
                  </Button>
                </>
              ) : (
                <Button
                  component={RouterLink}
                  to="/login"
                  size="small"
                  sx={{
                    px: 1.75,
                    py: 0.75,
                    color: isCitizenAuthActive ? 'primary.dark' : 'text.secondary',
                    bgcolor: isCitizenAuthActive ? 'primary.light' : 'transparent',
                    '&:hover': { bgcolor: isCitizenAuthActive ? 'primary.light' : '#F1F5F9', color: 'text.primary' },
                  }}
                >
                  로그인
                </Button>
              )}

              <Divider orientation="vertical" flexItem sx={{ mx: 0.5, my: 1 }} />

              <Button
                component={RouterLink}
                to="/admin/login"
                size="small"
                variant={isAdminActive ? 'contained' : 'outlined'}
                color="secondary"
                sx={{ px: 1.75, py: 0.625 }}
              >
                담당자
              </Button>

              {isAdminLoggedIn && (
                <Button
                  size="small"
                  variant="text"
                  color="inherit"
                  startIcon={<LogoutOutlinedIcon fontSize="small" />}
                  onClick={handleAdminLogout}
                  sx={{
                    px: 1.25,
                    py: 0.625,
                    color: 'text.secondary',
                    '&:hover': {
                      bgcolor: '#F1F5F9',
                      color: 'text.primary',
                    },
                  }}
                >
                  로그아웃
                </Button>
              )}
            </Stack>

            <IconButton
              edge="end"
              color="inherit"
              aria-label="메뉴 열기"
              onClick={() => setMobileDrawerOpen(true)}
              sx={{ display: { xs: 'flex', md: 'none' }, color: 'text.primary' }}
            >
              <MenuOutlinedIcon />
            </IconButton>
          </Toolbar>
        </Container>
      </AppBar>

      <Drawer
        anchor="right"
        open={mobileDrawerOpen}
        onClose={closeMobileDrawer}
        sx={{
          display: { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': { width: 260 },
        }}
      >
        <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
          <BrandMark size={24} />
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            분리온(On)
          </Typography>
        </Box>
        <Divider />
        <List sx={{ px: 1, py: 1 }}>
          <ListItemButton
            selected={isItemSearchActive}
            aria-expanded={mobileWasteOpen}
            onClick={() => setMobileWasteOpen((prev) => !prev)}
            sx={{
              borderRadius: 1.5,
              mb: 0.5,
              color: isItemSearchActive ? 'primary.dark' : 'text.primary',
              bgcolor: isItemSearchActive ? 'primary.light' : 'transparent',
              '&.Mui-selected': {
                bgcolor: 'primary.light',
                color: 'primary.dark',
              },
            }}
          >
            <ListItemText
              primary="품목 검색"
              slotProps={{ primary: { sx: { fontWeight: isItemSearchActive ? 700 : 500 } } }}
            />
            <KeyboardArrowDownIcon
              fontSize="small"
              sx={{
                transform: mobileWasteOpen ? 'rotate(180deg)' : 'none',
                transition: 'transform 0.15s',
              }}
            />
          </ListItemButton>

          <Collapse in={mobileWasteOpen} timeout="auto" unmountOnExit>
            <List component="div" disablePadding dense sx={{ pl: 1, pb: 0.5 }}>
              <ListItemButton
                selected={pathname === '/' && selectedWasteType === null}
                onClick={() => handleMobileNavigate('/')}
                sx={{ borderRadius: 1.5, mb: 0.25 }}
              >
                <ListItemText
                  primary="전체 품목"
                  slotProps={{
                    primary: {
                      sx: {
                        fontSize: '0.875rem',
                        fontWeight: pathname === '/' && selectedWasteType === null ? 700 : 500,
                      },
                    },
                  }}
                />
              </ListItemButton>
              <Divider sx={{ my: 0.5 }} />
              {WASTE_TYPES.map((type) => {
                const selected = selectedWasteType === type;
                return (
                  <ListItemButton
                    key={type}
                    selected={selected}
                    onClick={() => handleMobileNavigate(`/?type=${encodeURIComponent(type)}`)}
                    sx={{ borderRadius: 1.5, mb: 0.25, gap: 1 }}
                  >
                    <WasteTypeIcon type={type} size={24} />
                    <ListItemText
                      primary={type}
                      slotProps={{
                        primary: {
                          sx: {
                            fontSize: '0.875rem',
                            fontWeight: selected ? 700 : 500,
                          },
                        },
                      }}
                    />
                  </ListItemButton>
                );
              })}
            </List>
          </Collapse>

          {CITIZEN_NAV_ITEMS.map((item) => {
            const active = item.isActive(pathname);
            return (
              <ListItemButton
                key={item.to}
                component={RouterLink}
                to={item.to}
                selected={active}
                onClick={closeMobileDrawer}
                sx={{
                  borderRadius: 1.5,
                  mb: 0.5,
                  color: active ? 'primary.dark' : 'text.primary',
                  bgcolor: active ? 'primary.light' : 'transparent',
                  '&.Mui-selected': {
                    bgcolor: 'primary.light',
                    color: 'primary.dark',
                  },
                }}
              >
                <ListItemText
                  primary={item.label}
                  slotProps={{ primary: { sx: { fontWeight: active ? 700 : 500 } } }}
                />
              </ListItemButton>
            );
          })}

          {citizenUser ? (
            <>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2, py: 1 }}>
                <AccountCircleOutlinedIcon fontSize="small" sx={{ color: 'primary.main' }} />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {citizenUser.name}님
                </Typography>
              </Box>
              <ListItemButton onClick={handleCitizenLogout} sx={{ borderRadius: 1.5, mb: 0.5, color: 'text.secondary' }}>
                <ListItemIcon sx={{ minWidth: 32, color: 'text.secondary' }}>
                  <LogoutOutlinedIcon fontSize="small" />
                </ListItemIcon>
                <ListItemText primary="로그아웃" slotProps={{ primary: { sx: { fontWeight: 500 } } }} />
              </ListItemButton>
            </>
          ) : (
            <ListItemButton
              component={RouterLink}
              to="/login"
              selected={isCitizenAuthActive}
              onClick={closeMobileDrawer}
              sx={{
                borderRadius: 1.5,
                mb: 0.5,
                '&.Mui-selected': { bgcolor: 'primary.light', color: 'primary.dark' },
              }}
            >
              <ListItemText
                primary="로그인 · 회원가입"
                slotProps={{ primary: { sx: { fontWeight: isCitizenAuthActive ? 700 : 500 } } }}
              />
            </ListItemButton>
          )}

          <Divider sx={{ my: 1 }} />

          <ListItemButton
            component={RouterLink}
            to="/admin/login"
            selected={isAdminActive}
            onClick={closeMobileDrawer}
            sx={{
              borderRadius: 1.5,
              mb: 0.5,
              color: isAdminActive ? 'secondary.main' : 'text.primary',
              '&.Mui-selected': {
                bgcolor: '#EFF6FF',
                color: 'secondary.main',
              },
            }}
          >
            <ListItemText
              primary="담당자"
              slotProps={{ primary: { sx: { fontWeight: isAdminActive ? 700 : 500 } } }}
            />
          </ListItemButton>

          {isAdminLoggedIn && (
            <ListItemButton
              onClick={handleAdminLogout}
              sx={{
                borderRadius: 1.5,
                color: 'text.secondary',
              }}
            >
              <ListItemIcon sx={{ minWidth: 32, color: 'text.secondary' }}>
                <LogoutOutlinedIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText primary="로그아웃" slotProps={{ primary: { sx: { fontWeight: 500 } } }} />
            </ListItemButton>
          )}
        </List>
      </Drawer>

      <Container component="main" maxWidth="md" sx={{ flex: 1, py: { xs: 3, sm: 5 } }}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/items/:id" element={<ItemDetailPage />} />
          <Route path="/report" element={<ReportPage />} />
          <Route path="/my-report" element={<MyReportPage />} />
          <Route path="/login" element={<CitizenAuthPage key="login" mode="login" />} />
          <Route path="/signup" element={<CitizenAuthPage key="signup" mode="signup" />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin/reports" element={<AdminReportsPage />} />
          <Route path="/admin/reports/:id" element={<AdminReportDetailPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Container>
    </Box>
  );
}

export default App;
