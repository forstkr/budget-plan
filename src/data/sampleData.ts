import type { BudgetItem, ExpenseRecord } from '../types';

export function createSampleData(): { budgets: BudgetItem[]; expenses: ExpenseRecord[] } {
  const year = new Date().getFullYear();
  const now = new Date().toISOString();

  const budgets: BudgetItem[] = [
    {
      id: 'b-it-maint',
      fiscalYear: year,
      name: '행정전산망 유지관리 (PC 소모품)',
      department: '정보통신팀',
      budgetAmount: 6600000,
      accountCode:
        '활기찬 행정운영, 정보통신 인프라구축, 행정전산망 유지관리, 201)일반운영비, 01)사무관리비',
      accountParts: {
        policy: '활기찬 행정운영',
        unit: '정보통신 인프라구축',
        detail: '행정전산망 유지관리',
        budgetItem: '201)일반운영비',
        statItem: '01)사무관리비',
      },
      memo: '행정업무용 PC 부품·주변기기 및 전산 소모품 구입 예산',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'b-office-ops',
      fiscalYear: year,
      name: '청사 사무환경 및 비품 관리',
      department: '총무팀',
      budgetAmount: 12000000,
      accountCode:
        '효율적 기관운영, 청사시설 유지관리, 사무환경 개선, 201)일반운영비, 01)사무관리비',
      accountParts: {
        policy: '효율적 기관운영',
        unit: '청사시설 유지관리',
        detail: '사무환경 개선',
        budgetItem: '201)일반운영비',
        statItem: '01)사무관리비',
      },
      memo: '복사용지, 토너, 사무용품 및 소규모 수선비',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'b-meeting',
      fiscalYear: year,
      name: '사업추진 업무협의 및 간담회',
      department: '기획예산팀',
      budgetAmount: 3500000,
      accountCode:
        '효율적 기관운영, 기획조정 및 소통강화, 유관기관 업무협의, 203)업무추진비, 03)시책추진업무추진비',
      accountParts: {
        policy: '효율적 기관운영',
        unit: '기획조정 및 소통강화',
        detail: '유관기관 업무협의',
        budgetItem: '203)업무추진비',
        statItem: '03)시책추진업무추진비',
      },
      memo: '분기별 실무 간담회 및 자문회의 다과·식비',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const expenses: ExpenseRecord[] = [
    {
      id: 'e-1',
      budgetId: 'b-it-maint',
      date: `${year}-02-14`,
      title: '1분기 행정업무용 프린터 토너 및 전산 소모품 구입',
      amount: 1126340,
      vendor: '(주)한국오피스솔루션',
      paymentMethod: '조달청(G2B)',
      status: '완료',
      detailText: '붙임 참조',
      attachments: ['견적서 1부.'],
      memo: '부서 공용 복합기 토너 12개 외',
      createdAt: now,
    },
    {
      id: 'e-2',
      budgetId: 'b-it-maint',
      date: `${year}-04-08`,
      title: '노후 업무용 PC SSD 교체 및 메모리 증설 부품 구입',
      amount: 850000,
      vendor: '대한컴퓨터시스템',
      paymentMethod: '법인카드',
      status: '완료',
      detailText: '붙임 참조',
      attachments: ['견적서 1부.'],
      memo: 'NVMe SSD 5개, DDR4 RAM 10개',
      createdAt: now,
    },
    {
      id: 'e-3',
      budgetId: 'b-office-ops',
      date: `${year}-03-19`,
      title: '상반기 청사 공용 복사용지 및 일반 사무용품 구입',
      amount: 3420000,
      vendor: '오피스디포코리아',
      paymentMethod: '조달청(G2B)',
      status: '완료',
      detailText: '붙임 참조',
      attachments: ['견적서 1부.', '구입내역서 1부.'],
      memo: 'A4 복사용지 150박스 외',
      createdAt: now,
    },
    {
      id: 'e-4',
      budgetId: 'b-meeting',
      date: `${year}-05-11`,
      title: '상반기 정보화사업 유관기관 실무 간담회 급식비 집행',
      amount: 640000,
      vendor: '청담한정식',
      paymentMethod: '법인카드',
      status: '완료',
      detailText: '참석인원 16명 × 40,000원',
      attachments: ['회의 개최 계획서 1부.'],
      memo: '참석자 서명부 첨부 완료',
      createdAt: now,
    },
  ];

  return { budgets, expenses };
}
