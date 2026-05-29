import { Order } from './types';

export const INITIAL_ORDERS: Order[] = [];

const AR_NAMES = [
  "عبد الله الشمري", "ياسين التونسي", "نور الهدى", "كريم عبد العزيز",
  "هند الجابر", "سلطان العتيبي", "رنا السعيد", "مصطفى كامل", "زياد الرحبي"
];

const PRODUCTS = [
  { nameAr: "قلم ذكي للشاشات بلوتوث", price: 750 },
  { nameAr: "حقيبة سفر مقاومة للماء", price: 2990 },
  { nameAr: "كاميرا مراقبة ذكية لاسلكية", price: 1650 },
  { nameAr: "ماكينة قهوة إسبريسو محمولة", price: 3200 },
  { nameAr: "وسادة ميموري فوم طبية عالية الجودة", price: 850 },
  { nameAr: "باور بانك 20,000 مللي أمبير بقوة 100 وات", price: 1450 }
];

const PROVINCES = [
  "القاهرة", "الرياض", "دبي", "جيزة", "مكة المكرمة", "الشارقة", "الإسكندرية", "المنامة"
];

export function generateRandomOrder(): Order {
  const arbitraryId = Math.floor(1000 + Math.random() * 9000);
  const name = AR_NAMES[Math.floor(Math.random() * AR_NAMES.length)];
  const prod = PRODUCTS[Math.floor(Math.random() * PRODUCTS.length)];
  const prov = PROVINCES[Math.floor(Math.random() * PROVINCES.length)];
  const phone = `+20 1${Math.floor(Math.random() * 9)}${Math.floor(10000000 + Math.random() * 90000000)}`;
  
  const statuses: Order['status'][] = ["new", "confirmed", "shipped", "delivered"];
  const randomStatus = statuses[Math.floor(Math.random() * statuses.length)];

  const now = new Date();
  const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  return {
    id: `ORD-${arbitraryId}`,
    customerName: name,
    phone: phone,
    province: prov,
    product: prod.nameAr,
    price: prod.price,
    status: randomStatus,
    date: dateStr
  };
}
