import { AREAS, findArea } from '@/data/areas';
import { haversineM } from '@/lib/geo/haversine';
import type { LatLng } from '@/types';

const centers = AREAS.map(a => findArea(a.slug)!);
export function mealCenter(point: LatLng) {
  return centers.map(center => ({center, meters:haversineM(center,point)}))
    .sort((a,b)=>a.meters-b.meters)[0];
}
