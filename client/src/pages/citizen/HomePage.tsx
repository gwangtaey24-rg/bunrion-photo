// 화면 1 · 홈·검색 (/)
// 배치: 검색창 → 폐기물 분류 칸 → 품목 수 → '자주 틀려요' 품목 → 나머지 품목
// 폐기물 분류 칸(또는 헤더 '품목 검색' 메뉴)에서 분류를 고르면 /?type=분류 로 바뀌고 그 분류의 품목만 보여 준다.

import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import SearchIcon from '@mui/icons-material/Search';
import {
  Alert,
  Box,
  Card,
  CardContent,
  InputAdornment,
  List,
  ListItemButton,
  ListItemText,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import type { Item } from '../../../../shared/types';
import { CategoryChip, CommonMistakeChip } from './citizenUi';
import { InstallAppBanner } from './InstallAppBanner';
import { errorMessage, getItems } from './mock';
import { WasteTypeIcon, wasteTypeColors } from './WasteTypeIcon';
import { WASTE_TYPES, parseWasteType, wasteTypeOf, type WasteType } from './wasteTypes';

export function HomePage() {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const wasteType = parseWasteType(searchParams.get('type'));

  // 앞뒤 공백만 바뀐 입력은 같은 검색으로 보고 다시 요청하지 않는다.
  const q = query.trim();

  // 입력이 멈추고 250ms 뒤에 검색(검색어가 비면 기다리지 않고 바로). 늦게 도착한 이전 응답은 버린다.
  useEffect(() => {
    let ignore = false;
    setLoading(true);
    const timer = setTimeout(() => {
      getItems(q)
        .then((result) => {
          if (ignore) return;
          setItems(result);
          setError(null);
        })
        .catch((err: unknown) => {
          if (!ignore) setError(errorMessage(err));
        })
        .finally(() => {
          if (!ignore) setLoading(false);
        });
    }, q ? 250 : 0);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [q]);

  const shown = wasteType ? items.filter((item) => wasteTypeOf(item.category) === wasteType) : items;
  // '자주 틀려요' 품목을 위에, 나머지 품목을 그 아래에 둔다.
  const mistakes = shown.filter((item) => item.isCommonMistake);
  const others = shown.filter((item) => !item.isCommonMistake);
  const countLabel = q ? `'${q}' 검색 결과` : wasteType ?? '전체 품목';

  return (
    <Stack spacing={3}>
      <InstallAppBanner />
      <Box>
        <Typography variant="h1" gutterBottom>
          어떻게 버려야 할까요?
        </Typography>
        <Typography color="text.secondary">
          헷갈리는 품목 이름을 검색하면 대전시 기준으로 버리는 방법을 알려 드려요.
        </Typography>
      </Box>

      <TextField
        label="품목 검색"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="예: 페트병, 아이스팩"
        fullWidth
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon />
              </InputAdornment>
            ),
          },
        }}
        sx={{ '& .MuiInputBase-root': { bgcolor: 'background.paper' } }}
      />

      <WasteTypeTiles
        selected={wasteType}
        onSelect={(type) => setSearchParams(type === wasteType ? {} : { type })}
      />

      {error && <Alert severity="error">{error}</Alert>}

      {loading && items.length === 0 ? (
        <Stack spacing={1}>
          {[0, 1, 2].map((n) => (
            <Skeleton key={n} variant="rounded" height={64} />
          ))}
        </Stack>
      ) : !error && shown.length === 0 ? (
        <Card>
          <CardContent sx={{ p: { xs: 3, sm: 4 }, textAlign: 'center' }}>
            <Typography color="text.secondary">
              {/* 검색어 없이 분류만 골랐는데 0개면 그 분류에 품목이 정말 없는 것 */}
              {wasteType && !q
                ? `'${wasteType}'에 해당하는 품목은 아직 준비 중이에요.`
                : '검색 결과가 없어요. 다른 이름으로 찾아보세요.'}
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Box sx={{ opacity: loading ? 0.6 : 1, transition: 'opacity 0.15s' }}>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            {countLabel}{' '}
            <Typography component="span" sx={{ fontWeight: 700, color: 'text.primary' }}>
              {shown.length}개
            </Typography>
          </Typography>
          <Stack spacing={4}>
            {mistakes.length > 0 && (
              <ItemSection
                title="자주 틀려요"
                description="많은 분들이 헷갈리는 품목이에요. 먼저 확인해 보세요."
                items={mistakes}
                highlight
              />
            )}
            {others.length > 0 && <ItemSection title="다른 품목" items={others} />}
          </Stack>
        </Box>
      )}
    </Stack>
  );
}

type ItemSectionProps = {
  title?: string;
  description?: string;
  items: Item[];
  highlight?: boolean;
};

function ItemSection({ title, description, items, highlight = false }: ItemSectionProps) {
  return (
    <Box component="section">
      {title && (
        <Box sx={{ mb: 1.5 }}>
          <Typography variant="h2" component="h2">
            {title}{' '}
            <Typography component="span" variant="body2" color="text.secondary">
              {items.length}개
            </Typography>
          </Typography>
          {description && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {description}
            </Typography>
          )}
        </Box>
      )}

      {/* 강조 목록은 왼쪽 4px 에메랄드 강조선 (design-guide 7장 카드) */}
      <Card sx={highlight ? { borderLeft: '4px solid', borderLeftColor: 'primary.main' } : undefined}>
        <List disablePadding>
          {items.map((item, index) => (
            <ListItemButton
              key={item.id}
              component={RouterLink}
              to={`/items/${item.id}`}
              divider={index < items.length - 1}
              sx={{ py: 1.5, px: { xs: 2, sm: 3 }, gap: 1 }}
            >
              <ListItemText
                primary={item.name}
                slotProps={{ primary: { sx: { fontWeight: 600 } } }}
              />
              <Stack
                direction="row"
                spacing={1}
                useFlexGap
                sx={{ alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}
              >
                {item.isCommonMistake && <CommonMistakeChip />}
                <CategoryChip label={item.category} />
              </Stack>
              <ChevronRightIcon sx={{ color: 'text.secondary', flexShrink: 0 }} />
            </ListItemButton>
          ))}
        </List>
      </Card>
    </Box>
  );
}

type WasteTypeTilesProps = {
  selected: WasteType | null;
  onSelect: (type: WasteType) => void;
};

/** 폐기물 분류 칸 7개. 같은 칸을 다시 누르면 선택이 풀린다. */
function WasteTypeTiles({ selected, onSelect }: WasteTypeTilesProps) {
  return (
    <Box component="section">
      <Typography variant="h2" component="h2" sx={{ mb: 1.5 }}>
        폐기물 분류
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'repeat(3, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr))', md: 'repeat(7, minmax(0, 1fr))' },
          gap: 1,
        }}
      >
        {WASTE_TYPES.map((type) => {
          const active = selected === type;
          const { bg, color } = wasteTypeColors(type);
          return (
            <Box
              key={type}
              component="button"
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(type)}
              sx={{
                font: 'inherit',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 1,
                px: 0.5,
                py: 1.75,
                borderRadius: '16px',
                border: '2px solid',
                borderColor: active ? color : 'divider',
                bgcolor: active ? bg : 'background.paper',
                color: active ? color : 'text.primary',
                transition: 'background-color 0.15s, border-color 0.15s',
                '&:hover': { borderColor: color },
                '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
              }}
            >
              <WasteTypeIcon type={type} size={52} />
              <Typography variant="body2" sx={{ color: 'inherit', fontWeight: active ? 700 : 600, textAlign: 'center', wordBreak: 'keep-all' }}>
                {type}
              </Typography>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
