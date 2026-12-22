// 폐기물 분류 (생활폐기물 분리배출 누리집 '품목사전'의 폐기물 분류를 참고)
// https://www.wasteguide.or.kr/front/dischargeMethod/dictionary.do
// shared/types.ts 의 Item에는 이 값이 없어서, 주민 화면 안에서 Item.category 로 분류를 정한다.

export const WASTE_TYPES = [
  '재활용폐기물',
  '일반폐기물',
  '음식물류폐기물',
  '대형폐기물',
  '공사장 생활폐기물',
  '생활계 유해폐기물',
  '기타',
] as const;

export type WasteType = (typeof WASTE_TYPES)[number];

/** Item.category → 폐기물 분류. 표에 없는 분류는 '기타'로 본다. 품목을 추가하면 여기도 함께 채운다. */
const CATEGORY_TO_WASTE_TYPE: Record<string, WasteType> = {
  플라스틱: '재활용폐기물',
  종이: '재활용폐기물',
  종이팩: '재활용폐기물',
  유리: '재활용폐기물',
  일반쓰레기: '일반폐기물',
  금속: '재활용폐기물',
  비닐: '재활용폐기물',
  스티로폼: '재활용폐기물',
  가전: '재활용폐기물',
  '기타 자원': '재활용폐기물',
  음식물: '음식물류폐기물',
  '전지·조명': '생활계 유해폐기물',
};

export function wasteTypeOf(category: string): WasteType {
  return CATEGORY_TO_WASTE_TYPE[category] ?? '기타';
}

/** 주소의 ?type= 값이 올바른 분류인지 확인. 아니면 null */
export function parseWasteType(raw: string | null): WasteType | null {
  return WASTE_TYPES.find((type) => type === raw) ?? null;
}
