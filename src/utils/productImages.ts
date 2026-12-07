/**
 * v2 — مطابقة ذكية لصور المنتجات
 * منتج بلا رابط صورة (`imageUrl`) بياخد رسم توضيحي بهوية «التصميم الهادئ»
 * من مجموعة `public/product-imgs/*.svg` — مطابقة بالاسم العربي/الإنجليزي/SKU ثم بالتصنيف.
 */

type ImageMatch = { keys: RegExp; file: string };

/** مطابقة بالـ SKU — أدق من الأسماء، تُفحص أولًا */
const SKU_MAP: ImageMatch[] = [
  { keys: /TURK|ESPRESSO|CAPPUCCINO|HOT-CHOC|SPANISH|FRAPPE/i, file: 'coffee' },
  { keys: /WAFFLE|CHEESECAKE|CAKE/i, file: 'cake' },
  { keys: /MOJITO|PEPSI|SODA/i, file: 'mojito' },
  { keys: /WATER/i, file: 'water' },
  { keys: /MANGO|JUICE|SMOOTHIE/i, file: 'mango' },
  { keys: /GRILL|STEAK|KEBAB/i, file: 'grill' },
  { keys: /CHICKEN|CHICK/i, file: 'chicken' },
  { keys: /BURG/i, file: 'burger' },
  { keys: /PIZZA/i, file: 'pizza' },
  { keys: /PASTA|NOODLE/i, file: 'pasta' },
  { keys: /FRIES/i, file: 'fries' },
  { keys: /SANDWICH|SHAWARMA/i, file: 'sandwich' },
  { keys: /TUNA/i, file: 'tuna' },
  { keys: /OIL|GHEE/i, file: 'oil' },
  { keys: /FLOUR|SEMOLINA/i, file: 'flour' },
  { keys: /RICE|SUGAR|LENTIL|BEANS/i, file: 'ricebag' },
  { keys: /MILK|CHEESE|YOGURT|DAIRY/i, file: 'dairy' },
  { keys: /MKT-CHOC|GALAXY/i, file: 'dish' },
  { keys: /ARIEL|DETERGENT|CLEANER/i, file: 'dish' },
];

const NAME_MAP: ImageMatch[] = [
  { keys: /بيتزا|pizza|رنتش|ranch/i, file: 'pizza' },
  { keys: /برجر|burger|دبل/i, file: 'burger' },
  { keys: /دجاج|فراخ|chicken|دبل تشيكن/i, file: 'chicken' },
  { keys: /مشويات|كفتة|كباب|grill|mix/i, file: 'grill' },
  { keys: /بطاطس|فريز|fries|فرايز|بطاط/i, file: 'fries' },
  { keys: /سندوتش|شاورما|كرسب|ساندwich|sandwich|كريب/i, file: 'sandwich' },
  { keys: /كيك|تشيز|حلويات|molten|cake|سوفت|كريم/i, file: 'cake' },
  { keys: /موهيتو|mojito|مشروب غازي|كولا|سوفت درينك/i, file: 'mojito' },
  { keys: /مانجو|mango|فراولة|ليمون بالنعناع|strawberry/i, file: 'mango' },
  { keys: /باستا|مكرونة|معكرونة|فتوتشيني|ألفريدو|pasta|alfredo|نودلز/i, file: 'pasta' },
  { keys: /قهوة|كوفي|كوب|فنجان|كوب كبير|espresso|latte|coffee|كابتشينو|فلات وايت|أمريكانو/i, file: 'coffee' },
  { keys: /شاي|tea|كركديه|نعناع/i, file: 'tea' },
  { keys: /عصير|جوس|juice|سموذي|smoothie/i, file: 'juice' },
  { keys: /مياه|mineral|water|مياه معدنية/i, file: 'water' },
  { keys: /تونة|تونا|tuna|معلبات/i, file: 'tuna' },
  { keys: /زيت|سمنة|oil/i, file: 'oil' },
  { keys: /دقيق|flour|فريكة|سميد/i, file: 'flour' },
  { keys: /أرز|سكر|عدس|فول|فاصوليا|rice|sugar|باقه|بقة/i, file: 'ricebag' },
  { keys: /جبن|لبن|زبادي|ميست|بن fino|dairy|حليب/i, file: 'dairy' },
];

const CATEGORY_MAP: Array<{ keys: RegExp; file: string }> = [
  { keys: /pizza|بيتزا/i, file: 'pizza' },
  { keys: /burger|برجر/i, file: 'burger' },
  { keys: /grill|مشويات/i, file: 'grill' },
  { keys: /chicken|دجاج|فراخ/i, file: 'chicken' },
  { keys: /sandwich|سندوتش|شاورما/i, file: 'sandwich' },
  { keys: /fries|مقبلات|ساندجات|جانسبيري/i, file: 'fries' },
  { keys: /dessert|حلويات|كيك/i, file: 'cake' },
  { keys: /drinks|مشروبات|بارد/i, file: 'mojito' },
  { keys: /hot.*drink|ساخن/i, file: 'coffee' },
  { keys: /pasta|مكرونة/i, file: 'pasta' },
  { keys: /coffee|قهوة|بن/i, file: 'coffee' },
  { keys: /juice|عصير/i, file: 'juice' },
  { keys: /water|مياه/i, file: 'water' },
  { keys: /canned|معلبات|تونة/i, file: 'tuna' },
  { keys: /oil|زيت|سمنة/i, file: 'oil' },
  { keys: /flour|دقيق|بقالة|بضائع جافة/i, file: 'flour' },
  { keys: /rice|أرز|حبوب/i, file: 'ricebag' },
  { keys: /dairy|ألبان|أجبان/i, file: 'dairy' },
];

/** إرجاع مسار الصورة المطابقة، أو null لو مفيش مفتاح مناسب */
export function resolveProductImage(name?: string, category?: string, sku?: string): string | null {
  const sk = (sku || '').trim();
  if (sk) {
    for (const { keys, file } of SKU_MAP) {
      if (keys.test(sk)) return `/product-imgs/${file}.svg`;
    }
  }
  const n = (name || '').trim();
  if (n) {
    for (const { keys, file } of NAME_MAP) {
      if (keys.test(n)) return `/product-imgs/${file}.svg`;
    }
  }
  const c = (category || '').trim();
  if (c) {
    for (const { keys, file } of CATEGORY_MAP) {
      if (keys.test(c)) return `/product-imgs/${file}.svg`;
    }
  }
  return null;
}
