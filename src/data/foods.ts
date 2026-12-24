import type { SavedFood } from "../lib/records";

/** Everyday foods with approximate values, so search works offline.
 *  name | serving | kcal | protein | carbs | fat | fiber | sodium mg */
const TABLE = `
Egg|1 large|72|6.3|0.4|4.8|0|71
Egg whites|100 g|52|11|0.7|0.2|0|166
Chicken breast, cooked|100 g|165|31|0|3.6|0|74
Chicken thigh, cooked|100 g|209|26|0|10.9|0|88
Ground beef 90% lean, cooked|100 g|217|26|0|12|0|68
Ground turkey 93% lean, cooked|100 g|213|27|0|11.6|0|90
Sirloin steak, cooked|100 g|206|30|0|9|0|60
Pork loin, cooked|100 g|206|28|0|9.6|0|55
Salmon, cooked|100 g|206|22|0|12.4|0|61
Tuna, canned in water|100 g|116|26|0|0.8|0|247
Cod, cooked|100 g|105|23|0|0.9|0|78
Shrimp, cooked|100 g|99|24|0.2|0.3|0|111
Tofu, firm|100 g|144|17|2.8|8.7|2.3|14
Greek yogurt, plain nonfat|170 g|100|17|6|0.7|0|61
Cottage cheese, low fat|100 g|82|11|4.3|2.3|0|320
Milk, 2%|1 cup|122|8|12|4.8|0|115
Milk, whole|1 cup|149|7.7|12|7.9|0|105
Cheddar cheese|28 g|114|6.5|0.9|9.4|0|183
Whey protein powder|1 scoop (30 g)|120|24|3|1.5|0|130
White rice, cooked|100 g|130|2.7|28|0.3|0.4|1
Brown rice, cooked|100 g|123|2.7|26|1|1.6|4
Oats, dry|40 g|152|5.3|27|2.8|4|1
Pasta, cooked|100 g|158|5.8|31|0.9|1.8|1
Quinoa, cooked|100 g|120|4.4|21|1.9|2.8|7
Potato, baked|100 g|93|2.5|21|0.1|2.2|10
Sweet potato, baked|100 g|90|2|21|0.2|3.3|36
Bread, whole wheat|1 slice|81|4|14|1.1|1.9|146
Bread, white|1 slice|75|2.5|14|1|0.8|140
Bagel, plain|1 medium|277|11|55|1.4|2.4|443
Tortilla, flour|1 medium|146|3.8|25|3.2|1.4|331
Lentils, cooked|100 g|116|9|20|0.4|7.9|2
Black beans, cooked|100 g|132|8.9|24|0.5|8.7|1
Chickpeas, cooked|100 g|164|8.9|27|2.6|7.6|7
Banana|1 medium|105|1.3|27|0.4|3.1|1
Apple|1 medium|95|0.5|25|0.3|4.4|2
Orange|1 medium|62|1.2|15|0.2|3.1|0
Blueberries|100 g|57|0.7|14|0.3|2.4|1
Strawberries|100 g|32|0.7|7.7|0.3|2|1
Grapes|100 g|69|0.7|18|0.2|0.9|2
Avocado|100 g|160|2|8.5|14.7|6.7|7
Broccoli, cooked|100 g|35|2.4|7.2|0.4|3.3|41
Spinach, raw|100 g|23|2.9|3.6|0.4|2.2|79
Green beans, cooked|100 g|35|1.9|7.9|0.3|3.2|1
Carrots, raw|100 g|41|0.9|9.6|0.2|2.8|69
Mixed salad greens|100 g|17|1.5|3.3|0.2|1.8|28
Almonds|28 g|164|6|6.1|14.2|3.5|0
Peanut butter|2 tbsp|188|8|6.3|16|1.9|147
Olive oil|1 tbsp|119|0|0|13.5|0|0
Butter|1 tbsp|102|0.1|0|11.5|0|91
Honey|1 tbsp|64|0.1|17|0|0|1
Hummus|2 tbsp|50|2.4|4.3|2.9|1.8|114
Dark chocolate|28 g|170|2.2|13|12|3.1|6
Coffee, black|1 cup|2|0.3|0|0|0|5
Orange juice|1 cup|112|1.7|26|0.5|0.5|2
`;
export const FOODS: SavedFood[] = TABLE.trim().split("\n").map((line) => {
  const [name, serving, ...n] = line.split("|");
  const [kcal, protein, carbs, fat, fiber, sodium] = n.map(Number);
  return { name, serving, kcal, protein, carbs, fat, fiber, sodium };
});

interface OffProduct { product_name?: string; brands?: string; code?: string; nutriments?: Record<string, number | string | undefined> }
function fromOff(p: OffProduct): SavedFood | null {
  const n = p.nutriments ?? {};
  const v = (k: string) => { const x = Number(n[`${k}_100g`]); return Number.isFinite(x) && x >= 0 ? Math.round(x * 10) / 10 : undefined; };
  const kcal = v("energy-kcal");
  if (!p.product_name || kcal === undefined) return null;
  const sodium = v("sodium") === undefined ? undefined : Math.round(Number(n.sodium_100g) * 1000);
  return {
    name: p.brands ? `${p.product_name} (${p.brands.split(",")[0]})` : p.product_name, serving: "100 g",
    kcal, protein: v("proteins") ?? 0, carbs: v("carbohydrates") ?? 0, fat: v("fat") ?? 0, fiber: v("fiber"), sugar: v("sugars"), sodium,
  };
}
const OFF = "https://world.openfoodfacts.org";
const FIELDS = "product_name,brands,code,nutriments";

/** Packaged foods from Open Food Facts. Only the search words or barcode are sent. */
export async function searchOnline(query: string, signal?: AbortSignal): Promise<SavedFood[]> {
  const barcode = /^\d{8,14}$/.test(query.trim());
  const url = barcode ? `${OFF}/api/v2/product/${query.trim()}.json?fields=${FIELDS}`
    : `${OFF}/cgi/search.pl?action=process&json=1&page_size=20&fields=${FIELDS}&search_terms=${encodeURIComponent(query)}`;
  const res = await fetch(url, { signal });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error("Open Food Facts isn't answering right now");
  const body = (await res.json()) as { product?: OffProduct; products?: OffProduct[] };
  return (body.products ?? (body.product ? [body.product] : [])).map(fromOff).filter((f) => f !== null);
}
