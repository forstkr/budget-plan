import type { DraftTemplate } from '../types';

export const BUILT_IN_TEMPLATES: DraftTemplate[] = [
  {
    id: 'tpl-purchase',
    name: '물품 구입',
    category: '물품구입',
    isBuiltIn: true,
    titleTemplate: 'PC 유지보수를 위한 부품 및 소모품 구입 건의',
    introText: '행정업무용 PC 유지보수에 필요한 부품을 아래와 같이 구입하고자 합니다.',
    detailLabel: '구입내역',
    detailDefault: '붙임 참조',
  },
];
