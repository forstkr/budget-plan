export type ActiveTab = 'dashboard' | 'draft' | 'expenses' | 'converter';

export type BudgetLabelStyle = '예 산 액' | '사업예산';

export type PaymentMethod = '법인카드' | '계좌이체' | '조달청(G2B)' | '현금/기타';

export type ExpenseStatus = '완료' | '기안중';

export interface BudgetAccountParts {
  policy?: string;      // 정책사업 (예: 활기찬 행정운영)
  unit?: string;        // 단위사업 (예: 정보통신 인프라구축)
  detail?: string;      // 세부사업 (예: 행정전산망 유지관리)
  budgetItem?: string;  // 편성목 (예: 201)일반운영비)
  statItem?: string;    // 통계목 (예: 01)사무관리비)
}

export interface BudgetItem {
  id: string;
  fiscalYear: number;
  name: string;
  department: string;
  budgetAmount: number;
  accountCode: string;
  accountParts?: BudgetAccountParts;
  memo: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseRecord {
  id: string;
  budgetId: string;
  date: string;            // YYYY-MM-DD
  title: string;           // 지출 건명 / 기안 제목
  amount: number;          // 소요액(지출액)
  vendor: string;          // 거래처/지급처
  paymentMethod: PaymentMethod;
  status: ExpenseStatus;
  detailText: string;      // 5번 내역 (예: 붙임 참조 / 상세 품목)
  attachments: string[];   // 붙임 목록
  memo: string;
  createdAt: string;
}

export interface ExtraDraftItem {
  id: string;
  label: string;
  content: string;
}

export interface DraftTemplate {
  id: string;
  name: string;
  category: string;
  isBuiltIn: boolean;
  recipient: string;
  via: string;
  titleTemplate: string;
  introText: string;
  detailLabel: string;     // 예: 구입내역, 수리내역, 집행내역, 용역내역, 출장내역
  detailDefault: string;   // 예: 붙임 참조
  attachments: string[];   // 예: ['견적서 1부.']
  extraItems: Omit<ExtraDraftItem, 'id'>[];
}

export interface DraftState {
  templateId: string;
  budgetId: string;        // '' 이면 직접 입력 모드
  recipient: string;       // 수신 (기본: 내부결재)
  via: string;             // 경유 (빈 문자열이면 '(경유)'만 표기)
  title: string;           // 제목
  introText: string;       // 본문 서두 문장
  manualBudgetAmount: string;
  manualSpentAmount: string;
  requiredAmount: string;  // 소요액
  detailLabel: string;     // 5번 항목 라벨 (예: 구입내역)
  detailContent: string;   // 5번 항목 내용 (예: 붙임 참조)
  accountCode: string;     // 6번 예산과목
  extraItems: ExtraDraftItem[];
  attachments: string[];
  vendor: string;          // 지출 반영용 거래처(선택)
  expenseDate: string;     // 지출 반영용 일자
  paymentMethod: PaymentMethod;
}

export interface AppSettings {
  appendJeong: boolean;           // '정(正)' 붙이기 (예: 금일만원정)
  budgetLabelStyle: BudgetLabelStyle; // '예 산 액' vs '사업예산'
  boldRequiredAmount: boolean;    // 3. 소 요 액 굵게 강조
  selectedFiscalYear: number | 'all';
  docFontFamily: 'hamchorom' | 'malgun' | 'myeongjo';
}

export interface AppDataSnapshot {
  version: number;
  exportedAt: string;
  budgets: BudgetItem[];
  expenses: ExpenseRecord[];
  customTemplates: DraftTemplate[];
  settings: AppSettings;
}
