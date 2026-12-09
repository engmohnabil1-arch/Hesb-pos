// Sector seed constants split out of GeneralCommercialHub (phase 4 batch 3).
// Values are byte-identical to the in-file originals; only the residence moved,
// so stored hub keys and seed consumers see no behavior change.
import type { GymMemberSubscription } from '../types';

export interface PerfumeRawOilDrum {
  id: string;
  oilName: string;
  house: 'Givaudan سويسري' | 'Luzi سويسري' | 'Argeville فرنسي' | 'دهن شرقي أصلي';
  family: 'رجالي' | 'حريمي' | 'يونيسكس (مشترك)' | 'شرقي وعود';
  season: 'صيفي منعش' | 'شتوي دافئ' | 'جميع الفصول';
  topNotes: string;
  gramCostPrice: number;
  gramSellPrice: number;
  remainingGrams: number; // Out of 500g or 1000g aluminum drum
  drumCapacityGrams: number;
}

export const INITIAL_PERFUME_OIL_DRUMS: PerfumeRawOilDrum[] = [
  {
    id: 'oil-1',
    oilName: 'ديور سوفاج إكسترا (Sauvage Elixir)',
    house: 'Givaudan سويسري',
    family: 'رجالي',
    season: 'جميع الفصول',
    topNotes: 'برغموت، قرفة، عنبر، أخشاب',
    gramCostPrice: 5.5,
    gramSellPrice: 12,
    remainingGrams: 420,
    drumCapacityGrams: 500,
  },
  {
    id: 'oil-2',
    oilName: 'بكرات روج 540 (Baccarat Rouge 540)',
    house: 'Luzi سويسري',
    family: 'يونيسكس (مشترك)',
    season: 'شتوي دافئ',
    topNotes: 'زعفران، ياسمين، عنبر جريس، أرز',
    gramCostPrice: 7.0,
    gramSellPrice: 15,
    remainingGrams: 310,
    drumCapacityGrams: 500,
  },
  {
    id: 'oil-3',
    oilName: 'بلو دي شانيل (Bleu de Chanel)',
    house: 'Argeville فرنسي',
    family: 'رجالي',
    season: 'صيفي منعش',
    topNotes: 'جريب فروت، نعناع، بخور، صندل',
    gramCostPrice: 5.0,
    gramSellPrice: 11,
    remainingGrams: 385,
    drumCapacityGrams: 500,
  },
  {
    id: 'oil-4',
    oilName: 'كريد أفينتوس الملكي (Creed Aventus)',
    house: 'Givaudan سويسري',
    family: 'رجالي',
    season: 'صيفي منعش',
    topNotes: 'أناناس مدخن، برغموت، مسك، أخشاب البتولا',
    gramCostPrice: 6.5,
    gramSellPrice: 14,
    remainingGrams: 260,
    drumCapacityGrams: 500,
  },
  {
    id: 'oil-5',
    oilName: 'توم فورد عود وود (Tom Ford Oud Wood)',
    house: 'Luzi سويسري',
    family: 'شرقي وعود',
    season: 'شتوي دافئ',
    topNotes: 'عود كمبودي، حبهان، فانيليا، تونكا',
    gramCostPrice: 7.5,
    gramSellPrice: 16,
    remainingGrams: 190,
    drumCapacityGrams: 500,
  },
  {
    id: 'oil-6',
    oilName: 'سترونجر وذ يو إنتنسلي (Stronger With You)',
    house: 'Argeville فرنسي',
    family: 'رجالي',
    season: 'شتوي دافئ',
    topNotes: 'توفي، قرفة، فانيليا مدغشقر، كستناء',
    gramCostPrice: 5.5,
    gramSellPrice: 12,
    remainingGrams: 440,
    drumCapacityGrams: 500,
  },
  {
    id: 'oil-7',
    oilName: 'كوكو شانيل مدموازيل (Coco Mademoiselle)',
    house: 'Argeville فرنسي',
    family: 'حريمي',
    season: 'جميع الفصول',
    topNotes: 'برتقال، ورد جوري، باتشولي، فانيليا',
    gramCostPrice: 5.5,
    gramSellPrice: 12,
    remainingGrams: 350,
    drumCapacityGrams: 500,
  },
  {
    id: 'oil-8',
    oilName: 'ليبر إيف سان لوران (YSL Libre Intense)',
    house: 'Luzi سويسري',
    family: 'حريمي',
    season: 'شتوي دافئ',
    topNotes: 'لافندر فرنسي، زهر البرتقال، فانيليا',
    gramCostPrice: 6.0,
    gramSellPrice: 13,
    remainingGrams: 295,
    drumCapacityGrams: 500,
  },
  {
    id: 'oil-9',
    oilName: 'خمرة لطافة الملكي (Khamrah Royal)',
    house: 'Luzi سويسري',
    family: 'شرقي وعود',
    season: 'شتوي دافئ',
    topNotes: 'تمر، قرفة، برالين، فانيليا، مر',
    gramCostPrice: 5.0,
    gramSellPrice: 11,
    remainingGrams: 460,
    drumCapacityGrams: 500,
  },
  {
    id: 'oil-10',
    oilName: 'دهن عود كمبودي ومسك الطهارة الأبيض',
    house: 'دهن شرقي أصلي',
    family: 'شرقي وعود',
    season: 'جميع الفصول',
    topNotes: 'عود كمبودي معتق، مسك أبيض صافي، عنبر',
    gramCostPrice: 9.0,
    gramSellPrice: 20,
    remainingGrams: 145,
    drumCapacityGrams: 250,
  },
];

export const getRelativeDateIso = (offsetDays: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
};

export const INITIAL_GYM_MEMBERS: GymMemberSubscription[] = [
  {
    id: 'gm-1',
    memberCode: 'GYM-101',
    name: 'كابتن أحمد طارق المنشاوي',
    phone: '01012345678',
    planName: 'اشتراك جيم شهري شامل (حديد + كارديو)',
    firstJoinDate: getRelativeDateIso(-210), // مشترك منذ 7 شهور
    startDate: getRelativeDateIso(-28),
    endDate: getRelativeDateIso(2), // 2 days left (Yellow Expiring Soon!)
    pricePaid: 600,
    renewalsCountThisYear: 6,
    monthlyAttendanceCount: 18,
    totalAttendanceDays: 124,
    reminderDaysBeforeExpiry: 3,
    remainingPtSessions: 3,
    remainingInbodyCount: 1,
    isFrozen: false,
  },
  {
    id: 'gm-2',
    memberCode: 'GYM-102',
    name: 'كابتن محمود وائل الششتاوي',
    phone: '01123456789',
    planName: 'اشتراك جيم شهري شامل (حديد + كارديو)',
    firstJoinDate: getRelativeDateIso(-120), // مشترك منذ 4 شهور
    startDate: getRelativeDateIso(-29),
    endDate: getRelativeDateIso(1), // 1 day left (Yellow Expiring Soon!)
    pricePaid: 600,
    renewalsCountThisYear: 3,
    monthlyAttendanceCount: 21,
    totalAttendanceDays: 78,
    reminderDaysBeforeExpiry: 3,
    remainingPtSessions: 0,
    remainingInbodyCount: 1,
    isFrozen: false,
  },
  {
    id: 'gm-3',
    memberCode: 'GYM-103',
    name: 'كابتن عمر خالد عبد العزيز',
    phone: '01234567890',
    planName: 'اشتراك جيم شهري شامل (حديد + كارديو)',
    firstJoinDate: getRelativeDateIso(-300), // مشترك منذ 10 شهور
    startDate: getRelativeDateIso(-33),
    endDate: getRelativeDateIso(-3), // Expired 3 days ago (Red!)
    pricePaid: 600,
    renewalsCountThisYear: 9,
    monthlyAttendanceCount: 14,
    totalAttendanceDays: 165,
    reminderDaysBeforeExpiry: 3,
    remainingPtSessions: 0,
    remainingInbodyCount: 0,
    isFrozen: false,
  },
  {
    id: 'gm-4',
    memberCode: 'GYM-104',
    name: 'كابتن كريم سامح الجندي',
    phone: '01098765432',
    planName: 'اشتراك ربع سنوي VIP (3 شهور + InBody)',
    firstJoinDate: getRelativeDateIso(-365), // مشترك منذ سنة كاملة
    startDate: getRelativeDateIso(-20),
    endDate: getRelativeDateIso(70), // 70 days left (Green Active!)
    pricePaid: 1500,
    renewalsCountThisYear: 4,
    monthlyAttendanceCount: 16,
    totalAttendanceDays: 210,
    reminderDaysBeforeExpiry: 5,
    remainingPtSessions: 8,
    remainingInbodyCount: 2,
    isFrozen: false,
  },
];

export function calculateMemberDaysRemaining(endDateIso: string): number {
  const end = new Date(endDateIso + 'T23:59:59');
  const now = new Date();
  return Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

