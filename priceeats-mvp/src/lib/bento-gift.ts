import { CENTER_PRESETS, VISIBLE_PRESETS } from '@/data/centers';
import { haversineM } from '@/lib/geo/haversine';
import { DIST_OPTIONS } from '@/lib/search/params';
import type { FoodView, SearchParams } from '@/types';

/** 送朋友一盒的連結。出發地不是預設地點時，改用離店家最近的預設地點，不帶使用者的位置 */
export function giftUrl({ origin, v, params, preset }: { origin: string; v: FoodView; params: SearchParams; preset: boolean }): string {
  const shop = { lat: v.restaurant.latitude, lng: v.restaurant.longitude };
  // 座標要真的等於某個預設地點才沿用 (preset 誤傳也不外洩)
  const safe = preset && CENTER_PRESETS.some((c) => Math.abs(c.lat - params.lat) < 1e-4 && Math.abs(c.lng - params.lng) < 1e-4);
  const center = safe ? params : [...VISIBLE_PRESETS].sort((a, b) => haversineM(a, shop) - haversineM(b, shop))[0];
  const meters = haversineM(center, shop);
  const fit = DIST_OPTIONS.find((d) => d >= meters) ?? Math.ceil(meters);
  const q = new URLSearchParams({
    budget: String(Math.max(params.budget, v.food.price)),
    dist: String(safe ? Math.max(params.dist, fit) : fit),
    lat: center.lat.toFixed(5),
    lng: center.lng.toFixed(5),
    gift: v.food.id,
    ref: 'share',
  });
  return origin.replace(/\/+$/, '') + '/?' + q;
}

export function readGift(search: string): string | null {
  const id = new URLSearchParams(search).get('gift');
  return id && /^[\w-]{1,64}$/.test(id) ? id : null;
}
