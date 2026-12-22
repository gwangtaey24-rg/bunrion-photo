// 주민 화면 4개가 함께 쓰는 작은 부품.
// 색 값은 docs/design-guide.md 3장·7장을 따른다.

import { Chip } from '@mui/material';
import type { ReportStatus } from '../../../../shared/types';

/** 제보 상태 색 (design-guide 3장 '제보 상태 색') */
export const STATUS_STYLE: Record<ReportStatus, { bg: string; color: string }> = {
  접수: { bg: '#EFF6FF', color: '#1976D2' },
  처리중: { bg: '#FEF3C7', color: '#B45309' },
  완료: { bg: '#ECFDF5', color: '#047857' },
};

/** 제보 상태 칩: 색만으로 구분하지 않도록 글자를 항상 함께 보여 준다. */
export function StatusChip({ status, size = 'small' }: { status: ReportStatus; size?: 'small' | 'medium' }) {
  const style = STATUS_STYLE[status];
  return (
    <Chip
      label={status}
      size={size}
      sx={{ bgcolor: style.bg, color: style.color, fontWeight: 600 }}
    />
  );
}

/** '자주 틀려요' 칩: 연한 초록 바탕 + 진한 초록 글자 */
export function CommonMistakeChip() {
  return (
    <Chip
      label="자주 틀려요"
      size="small"
      sx={{ bgcolor: 'primary.light', color: 'primary.dark', fontWeight: 600 }}
    />
  );
}

/** 품목 분류 칩: 흰 바탕 + 테두리 + 보조 글자색 */
export function CategoryChip({ label }: { label: string }) {
  return (
    <Chip
      label={label}
      size="small"
      variant="outlined"
      sx={{ bgcolor: 'background.paper', borderColor: 'divider', color: 'text.secondary' }}
    />
  );
}
