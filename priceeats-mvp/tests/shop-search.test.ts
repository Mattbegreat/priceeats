import { describe, expect, it } from 'vitest';
import { searchName, searchPlace, shopSearchUrl } from '@/lib/shop-search';

const q = (name: string, address: string) => new URL(shopSearchUrl(name, address)).searchParams.get('q');

describe('看網友怎麼寫這家店', () => {
  it('店名留下網友會用的叫法', () => {
    expect(searchName('永泰香精緻小吃')).toBe('永泰香精緻小吃');
    expect(searchName('上野烤肉飯-南港店')).toBe('上野烤肉飯');
    expect(searchName('佐藤咖哩 復興店')).toBe('佐藤咖哩');
    expect(searchName('天天烤肉飯（南港店）')).toBe('天天烤肉飯');
    expect(searchName('（汐止）大熯炸碳烤本鋪')).toBe('大熯炸碳烤本鋪');
    expect(searchName('🥘小石鍋東湖店🍦 小火鍋｜丼飯')).toBe('小石鍋東湖店 小火鍋');
    expect(searchName('《身煎百戰-上海鐵鍋生煎包》')).toBe('身煎百戰-上海鐵鍋生煎包');
    expect(searchName('油雞/醉雞 輕食餐盒 內湖康寧店')).toBe('油雞 醉雞 輕食餐盒');
    expect(searchName('Fa Burger大安店')).toBe('Fa Burger大安店');
    expect(searchName('盛合屋－忠孝SOGO店')).toBe('盛合屋');
  });
  it('地址取行政區與路名', () => {
    expect(searchPlace('221新北市汐止區秀山里仁愛路28號')).toEqual(['汐止', '仁愛路']);
    expect(searchPlace('115臺北市南港區中南里忠孝東路七段359號8樓')).toEqual(['南港', '忠孝東路七段']);
    expect(searchPlace('221新北市汐止區禮門里觀光夜市72號')).toEqual(['汐止', '觀光夜市']);
    expect(searchPlace('221新北市汐止區復興里')).toEqual(['汐止']);
    expect(searchPlace('No. 37號, Xinmin St, 三重里南港區臺北市115')).toEqual(['南港']);
    expect(searchPlace('')).toEqual([]);
  });
  it('單一詞店名用引號鎖定，夾雜空白的不鎖定', () => {
    expect(q('永泰香精緻小吃', '221新北市汐止區秀山里仁愛路28號')).toBe('"永泰香精緻小吃" 汐止 仁愛路 食記');
    expect(q('PONPIO 澎湃噢', '221新北市汐止區新昌里忠孝東路238號')).toBe('PONPIO 澎湃噢 汐止 忠孝東路 食記');
  });
});
