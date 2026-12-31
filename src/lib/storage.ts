import type { AppData } from '../types';
import { getCurrentMonthISO, getTodayISO } from './format';

const STORAGE_KEY = 'al_amanah_society_data_v1';
const SESSION_KEY = 'al_amanah_session_user_id_v1';

function buildSeedData(): AppData {
  const today = getTodayISO();
  const currentMonth = getCurrentMonthISO();
  const prevDate = new Date();
  prevDate.setMonth(prevDate.getMonth() - 1);
  const prevMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

  return {
    users: [],
    society: {
      name: 'ইত্তেহাদুল ওলামা ফাউন্ডেশন',
      tagline: 'পারস্পরিক সহযোগিতা, কর্জে হাসানা ও হালাল বিনিয়োগ',
      registrationNo: 'সমি-২০২৪/ঢাকা-০৮৪২',
      address: 'বাড়ি ১২, রোড ৪, সেক্টর ৭, উত্তরা, ঢাকা-১২৩০',
      email: 'contact@ittehadululama.org',
      officeHours: 'প্রতি শুক্রবার বিকাল ৪:০০ – সন্ধ্যা ৭:০০',
      helplinePhone: '01700-000000',
      defaultMonthlyDue: 1000,
      bkashNumber: '01711-000001',
      nagadNumber: '01811-000002',
      committee: [
        { role: 'সভাপতি', name: 'মোঃ রফিকুল ইসলাম', phone: '01711-123456' },
        { role: 'সাধারণ সম্পাদক', name: 'মাওলানা মাহমুদুল হাসান', phone: '01812-234567' },
        { role: 'কোষাধ্যক্ষ', name: 'মোঃ তানভীর আহমেদ', phone: '01913-345678' },
      ],
    },
    members: [
      {
        id: 'mem_01',
        memberNo: 'AM-001',
        name: 'মোঃ রফিকুল ইসলাম',
        fatherOrHusband: 'মৃত আঃ জব্বার',
        address: 'বাড়ি ৮, ব্লক খ, মিরপুর ১০, ঢাকা',
        nomineeName: 'মোসাঃ সালমা বেগম',
        nomineeRelation: 'স্ত্রী',
        nomineeAddress: 'বাড়ি ৮, ব্লক খ, মিরপুর ১০, ঢাকা',
        nid: '1985269401234',
        mobile: '01711123456',
        monthlyDueAmount: 1000,
        joinDate: '2025-01-05',
        status: 'active',
        notes: 'প্রতিষ্ঠাতা সদস্য ও সভাপতি',
      },
      {
        id: 'mem_02',
        memberNo: 'AM-002',
        name: 'মাওলানা মাহমুদুল হাসান',
        fatherOrHusband: 'মোঃ শফিকুর রহমান',
        address: 'রোড ২, আজমপুর, উত্তরা, ঢাকা',
        nomineeName: 'মোসাঃ ফাতেমা খাতুন',
        nomineeRelation: 'স্ত্রী',
        nomineeAddress: 'রোড ২, আজমপুর, উত্তরা, ঢাকা',
        nid: '1989269405678',
        mobile: '01812234567',
        monthlyDueAmount: 1000,
        joinDate: '2025-01-10',
        status: 'active',
        notes: 'সাধারণ সম্পাদক',
      },
      {
        id: 'mem_03',
        memberNo: 'AM-003',
        name: 'মোঃ তানভীর আহমেদ',
        fatherOrHusband: 'মোঃ নুরুল আমিন',
        address: 'ফ্ল্যাট ৩বি, বাসা ১৯, খিলক্ষেত, ঢাকা',
        nomineeName: 'মোঃ সাকিব আহমেদ',
        nomineeRelation: 'ভাই',
        nomineeAddress: 'গ্রাম: চরফ্যাশন, ভোলা',
        nid: '1992269409101',
        mobile: '01913345678',
        monthlyDueAmount: 1000,
        joinDate: '2025-01-15',
        status: 'active',
        notes: 'কোষাধ্যক্ষ',
      },
      {
        id: 'mem_04',
        memberNo: 'AM-004',
        name: 'মোঃ কামরুল ইসলাম',
        fatherOrHusband: 'মোঃ হাবিবুর রহমান',
        address: 'বাজার রোড, টঙ্গী পূর্ব, গাজীপুর',
        nomineeName: 'মোসাঃ রোকসানা আক্তার',
        nomineeRelation: 'স্ত্রী',
        nomineeAddress: 'বাজার রোড, টঙ্গী পূর্ব, গাজীপুর',
        nid: '1990339402233',
        mobile: '01614456789',
        monthlyDueAmount: 1000,
        joinDate: '2025-02-01',
        status: 'active',
      },
      {
        id: 'mem_05',
        memberNo: 'AM-005',
        name: 'মোঃ সাইফুল্লাহ খান',
        fatherOrHusband: 'মোঃ আনোয়ার হোসেন',
        address: 'দক্ষিণখান, উত্তরা, ঢাকা',
        nomineeName: 'মোঃ ইব্রাহিম খান',
        nomineeRelation: 'পিতা',
        nomineeAddress: 'দক্ষিণখান, উত্তরা, ঢাকা',
        nid: '1994269404455',
        mobile: '01515567890',
        monthlyDueAmount: 1000,
        joinDate: '2025-03-01',
        status: 'active',
      },
      {
        id: 'mem_06',
        memberNo: 'AM-006',
        name: 'মোসাঃ নাসরিন সুলতানা',
        fatherOrHusband: 'মোঃ জালাল উদ্দিন',
        address: 'সেক্টর ১১, উত্তরা, ঢাকা',
        nomineeName: 'মোঃ জালাল উদ্দিন',
        nomineeRelation: 'স্বামী',
        nomineeAddress: 'সেক্টর ১১, উত্তরা, ঢাকা',
        nid: '1991269406677',
        mobile: '01716678901',
        monthlyDueAmount: 1000,
        joinDate: '2025-04-01',
        status: 'active',
      },
    ],
    applications: [],
    contributions: [
      {
        id: 'con_01',
        memberId: 'mem_01',
        memberName: 'মোঃ রফিকুল ইসলাম',
        kind: 'monthly_due',
        month: currentMonth,
        amount: 1000,
        date: `${currentMonth}-03`,
        method: 'cash',
        receiptNo: 'CD-2612-1001',
      },
      {
        id: 'con_02',
        memberId: 'mem_02',
        memberName: 'মাওলানা মাহমুদুল হাসান',
        kind: 'monthly_due',
        month: currentMonth,
        amount: 1000,
        date: `${currentMonth}-04`,
        method: 'bkash',
        receiptNo: 'CD-2612-1002',
      },
      {
        id: 'con_03',
        memberId: 'mem_03',
        memberName: 'মোঃ তানভীর আহমেদ',
        kind: 'monthly_due',
        month: currentMonth,
        amount: 1000,
        date: `${currentMonth}-05`,
        method: 'nagad',
        receiptNo: 'CD-2612-1003',
      },
      {
        id: 'con_04',
        memberId: 'mem_04',
        memberName: 'মোঃ কামরুল ইসলাম',
        kind: 'monthly_due',
        month: prevMonth,
        amount: 1000,
        date: `${prevMonth}-08`,
        method: 'cash',
        receiptNo: 'CD-2611-0981',
      },
      {
        id: 'con_05',
        memberId: 'mem_01',
        memberName: 'মোঃ রফিকুল ইসলাম',
        kind: 'donation',
        month: currentMonth,
        amount: 5000,
        date: `${currentMonth}-06`,
        method: 'bank',
        note: 'কর্জে হাসানা তহবিল বৃদ্ধি অনুদান',
        receiptNo: 'DN-2612-2001',
      },
      {
        id: 'con_06',
        memberName: 'শুভাকাঙ্ক্ষী (গোপনীয়)',
        kind: 'donation',
        month: prevMonth,
        amount: 10000,
        date: `${prevMonth}-14`,
        method: 'cash',
        note: 'সমিতির কল্যাণ তহবিলে এককালীন অনুদান',
        receiptNo: 'DN-2611-1994',
      },
    ],
    facilities: [
      {
        id: 'fac_01',
        memberId: 'mem_04',
        recipientName: 'মোঃ কামরুল ইসলাম',
        recipientMobile: '01614456789',
        type: 'qarz',
        purpose: 'জরুরি চিকিৎসা সহায়তা (সুদমুক্ত কর্জে হাসানা)',
        principalAmount: 20000,
        profitRatePercent: 0,
        expectedProfit: 0,
        totalRepayable: 20000,
        paidPrincipal: 8000,
        paidProfit: 0,
        installmentCount: 10,
        installmentAmount: 2000,
        startDate: `${prevMonth}-01`,
        dueDate: '2027-08-30',
        status: 'active',
        notes: 'মাসিক কিস্তি প্রতি মাসের ১০ তারিখের মধ্যে পরিশোধযোগ্য।',
      },
      {
        id: 'fac_02',
        memberId: 'mem_05',
        recipientName: 'মোঃ সাইফুল্লাহ খান',
        recipientMobile: '01515567890',
        type: 'investment',
        purpose: 'মৌসুমি খাদ্যপণ্য ও পাইকারি চাল ব্যবসা (মুদারাবা বিনিয়োগ)',
        principalAmount: 50000,
        profitRatePercent: 12,
        expectedProfit: 6000,
        totalRepayable: 56000,
        paidPrincipal: 10000,
        paidProfit: 1200,
        installmentCount: 10,
        installmentAmount: 5600,
        startDate: `${prevMonth}-05`,
        dueDate: '2027-09-05',
        status: 'active',
        notes: 'চুক্তি অনুযায়ী লভ্যাংশের নির্ধারিত অংশ কিস্তিতে জমা হবে।',
      },
    ],
    installments: [
      {
        id: 'ins_01',
        facilityId: 'fac_01',
        recipientName: 'মোঃ কামরুল ইসলাম',
        facilityType: 'qarz',
        installmentNo: 1,
        principalPart: 4000,
        profitPart: 0,
        totalAmount: 4000,
        date: `${prevMonth}-20`,
        method: 'cash',
        note: '১ম ও ২য় কিস্তি একত্রে আদায়',
        receiptNo: 'KS-2611-3001',
      },
      {
        id: 'ins_02',
        facilityId: 'fac_01',
        recipientName: 'মোঃ কামরুল ইসলাম',
        facilityType: 'qarz',
        installmentNo: 2,
        principalPart: 4000,
        profitPart: 0,
        totalAmount: 4000,
        date: `${currentMonth}-10`,
        method: 'bkash',
        note: '৩য় ও ৪র্থ কিস্তি পরিশোধ',
        receiptNo: 'KS-2612-3002',
      },
      {
        id: 'ins_03',
        facilityId: 'fac_02',
        recipientName: 'মোঃ সাইফুল্লাহ খান',
        facilityType: 'investment',
        installmentNo: 1,
        principalPart: 10000,
        profitPart: 1200,
        totalAmount: 11200,
        date: `${currentMonth}-12`,
        method: 'bank',
        note: '১ম ও ২য় কিস্তি এবং অর্জিত মুনাফা',
        receiptNo: 'KS-2612-3003',
      },
    ],
    ledger: [
      {
        id: 'led_00',
        type: 'income',
        category: 'প্রারম্ভিক তহবিল',
        title: 'পূর্ববর্তী বছরের স্থিতি (ক্যাশ ও ব্যাংক)',
        amount: 120000,
        date: '2026-01-01',
      },
      {
        id: 'led_01',
        type: 'income',
        category: 'মাসিক চাঁদা',
        title: `মাসিক চাঁদা আদায় — মোঃ রফিকুল ইসলাম`,
        amount: 1000,
        date: `${currentMonth}-03`,
        referenceId: 'con_01',
      },
      {
        id: 'led_02',
        type: 'income',
        category: 'মাসিক চাঁদা',
        title: `মাসিক চাঁদা আদায় — মাওলানা মাহমুদুল হাসান`,
        amount: 1000,
        date: `${currentMonth}-04`,
        referenceId: 'con_02',
      },
      {
        id: 'led_03',
        type: 'income',
        category: 'মাসিক চাঁদা',
        title: `মাসিক চাঁদা আদায় — মোঃ তানভীর আহমেদ`,
        amount: 1000,
        date: `${currentMonth}-05`,
        referenceId: 'con_03',
      },
      {
        id: 'led_04',
        type: 'income',
        category: 'অনুদান',
        title: 'অনুদান — মোঃ রফিকুল ইসলাম',
        amount: 5000,
        date: `${currentMonth}-06`,
        referenceId: 'con_05',
      },
      {
        id: 'led_05',
        type: 'income',
        category: 'অনুদান',
        title: 'এককালীন কল্যাণ অনুদান',
        amount: 10000,
        date: `${prevMonth}-14`,
        referenceId: 'con_06',
      },
      {
        id: 'led_06',
        type: 'expense',
        category: 'কর্জে হাসানা বিতরণ',
        title: 'কর্জে হাসানা প্রদান — মোঃ কামরুল ইসলাম',
        amount: 20000,
        date: `${prevMonth}-01`,
        referenceId: 'fac_01',
      },
      {
        id: 'led_07',
        type: 'expense',
        category: 'বিনিয়োগ বিতরণ',
        title: 'মুদারাবা বিনিয়োগ — মোঃ সাইফুল্লাহ খান',
        amount: 50000,
        date: `${prevMonth}-05`,
        referenceId: 'fac_02',
      },
      {
        id: 'led_08',
        type: 'income',
        category: 'কিস্তি আদায়',
        title: 'কিস্তি আদায় (আসল) — মোঃ কামরুল ইসলাম',
        amount: 8000,
        date: `${currentMonth}-10`,
        referenceId: 'ins_02',
      },
      {
        id: 'led_09',
        type: 'income',
        category: 'বিনিয়োগ মুনাফা',
        title: 'কিস্তি ও মুনাফা আদায় — মোঃ সাইফুল্লাহ খান',
        amount: 11200,
        date: `${currentMonth}-12`,
        referenceId: 'ins_03',
      },
      {
        id: 'led_10',
        type: 'expense',
        category: 'অফিস ও আপ্যায়ন',
        title: 'মাসিক সাধারণ সভার আপ্যায়ন ও খাতা-কলম',
        amount: 1850,
        date: today,
      },
    ],
    notices: [
      {
        id: 'not_01',
        title: 'মাসিক সাধারণ সভা ও চাঁদা জমা দেওয়ার শেষ তারিখ',
        month: currentMonth,
        date: today,
        body: 'সম্মানিত সকল সদস্যকে জানানো যাচ্ছে যে, আগামী শুক্রবার বিকাল ৪:৩০ ঘটিকায় সমিতির কার্যালয়ে মাসিক সাধারণ সভা অনুষ্ঠিত হবে। সভায় চলতি মাসের চাঁদা জমা, কর্জে হাসানা আবেদন পর্যালোচনা এবং বিনিয়োগের লভ্যাংশ নিয়ে আলোচনা করা হবে। সকল সদস্যকে যথাসময়ে উপস্থিত থাকার অনুরোধ করা হলো।',
        author: 'সাধারণ সম্পাদক',
        pinned: true,
      },
      {
        id: 'not_02',
        title: 'বকেয়া কিস্তি ও নমিনী তথ্য হালনাগাদ প্রসঙ্গে',
        month: currentMonth,
        date: `${currentMonth}-02`,
        body: 'যে সকল সদস্যের পূর্ববর্তী মাসের চাঁদা বা কিস্তি বকেয়া রয়েছে, তাদের আগামী ১০ তারিখের মধ্যে কোষাধ্যক্ষের নিকট পরিশোধ করার জন্য অনুরোধ জানানো হচ্ছে। পাশাপাশি সদস্য তালিকায় এনআইডি ও নমিনীর ঠিকানা সঠিক আছে কিনা যাচাই করে নেবেন।',
        author: 'কোষাধ্যক্ষ',
        pinned: false,
      },
    ],
  };
}

function buildEmptyData(): AppData {
  return {
    users: [],
    society: {
      name: 'ইত্তেহাদুল ওলামা ফাউন্ডেশন',
      tagline: 'পারস্পরিক সহযোগিতা, কর্জে হাসানা ও হালাল বিনিয়োগ',
      registrationNo: '',
      address: '',
      email: '',
      officeHours: '',
      helplinePhone: '',
      defaultMonthlyDue: 1000,
      bkashNumber: '',
      nagadNumber: '',
      committee: [
        { role: 'সভাপতি', name: '', phone: '' },
        { role: 'সাধারণ সম্পাদক', name: '', phone: '' },
        { role: 'কোষাধ্যক্ষ', name: '', phone: '' },
      ],
    },
    members: [],
    applications: [],
    contributions: [],
    facilities: [],
    installments: [],
    ledger: [],
    notices: [],
  };
}

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const empty = buildEmptyData();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(empty));
      return empty;
    }
    const parsed = JSON.parse(raw) as Partial<AppData>;
    const empty = buildEmptyData();
    const mergedSociety = parsed.society ? { ...empty.society, ...parsed.society } : empty.society;
    if (mergedSociety.name === 'আল-আমানাহ কল্যাণ সমিতি') {
      mergedSociety.name = 'ইত্তেহাদুল ওলামা ফাউন্ডেশন';
    }
    if (mergedSociety.email === 'contact@alamanah-samity.org') {
      mergedSociety.email = 'contact@ittehadululama.org';
    }
    const rawUsers = Array.isArray(parsed.users) ? parsed.users : [];
    const normalizedUsers = rawUsers.map((u) => ({
      ...u,
      role: (u.role === 'super_admin' || u.role === 'admin' || u.role === 'member'
        ? u.role
        : 'member') as AppData['users'][number]['role'],
    }));
    if (normalizedUsers.length > 0 && !normalizedUsers.some((u) => u.role === 'super_admin')) {
      const adminIdx = normalizedUsers.findIndex((u) => u.role === 'admin');
      const promoteIdx = adminIdx >= 0 ? adminIdx : 0;
      normalizedUsers[promoteIdx] = { ...normalizedUsers[promoteIdx], role: 'super_admin' };
    }
    return {
      users: normalizedUsers,
      members: Array.isArray(parsed.members) ? parsed.members : [],
      applications: Array.isArray(parsed.applications) ? parsed.applications : [],
      contributions: Array.isArray(parsed.contributions) ? parsed.contributions : [],
      facilities: Array.isArray(parsed.facilities) ? parsed.facilities : [],
      installments: Array.isArray(parsed.installments) ? parsed.installments : [],
      ledger: Array.isArray(parsed.ledger) ? parsed.ledger : [],
      notices: Array.isArray(parsed.notices) ? parsed.notices : [],
      society: mergedSociety,
    };
  } catch {
    return buildEmptyData();
  }
}

export function saveAppData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Storage quota exceeded — silently guard to avoid crashing UI
  }
}

export function loadSessionUserId(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function saveSessionUserId(userId: string | null): void {
  try {
    if (userId) {
      localStorage.setItem(SESSION_KEY, userId);
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function exportBackupJSON(data: AppData): void {
  const safeExport = {
    exportedAt: new Date().toISOString(),
    app: 'al-amanah-samity',
    data: {
      ...data,
      // Exclude password hashes from backup export for basic safety
      users: data.users.map(({ passwordHash: _omit, ...rest }) => ({ ...rest, passwordHash: '' })),
    },
  };
  const blob = new Blob([JSON.stringify(safeExport, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `samity-backup-${getTodayISO()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function resetToSampleData(): AppData {
  const seed = buildSeedData();
  saveAppData(seed);
  return seed;
}

export function clearAllAppData(currentData: AppData): AppData {
  const empty = buildEmptyData();
  const cleared: AppData = {
    ...empty,
    users: currentData.users,
    society: {
      ...empty.society,
      name: currentData.society.name || empty.society.name,
      tagline: currentData.society.tagline || empty.society.tagline,
    },
  };
  saveAppData(cleared);
  return cleared;
}
