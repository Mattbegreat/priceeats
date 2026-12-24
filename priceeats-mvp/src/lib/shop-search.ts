import { shopTitle } from '@/lib/search/menu-review';

/** 店名去掉括號註記、表情符號與分店尾碼，留下網友寫文章時會用的叫法 */
export function searchName(name: string): string {
  const plain = shopTitle(name)
    .replace(/[（(【[][^）)】\]]*[）)】\]]/g, ' ')
    .replace(/[\p{Extended_Pictographic}\uFE0F「」『』《》]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const parts = plain.split(/[/|｜│]/).map((s) => s.trim());
  // 「油雞/醉雞 輕食餐盒」這種斜線前太短，整串留著才認得出是哪家
  const head = parts[0].length >= 3 ? parts[0] : parts.join(' ');
  const core = head.replace(/\s*[-－—–\s]\s*(?:\p{Script=Han}|SOGO|CITYLINK|LaLaport){1,10}[店站]$/iu, '').trim();
  return core.length >= 2 ? core : head || name;
}

/** 地址裡的行政區與路名，用來跟同名店區分 */
export function searchPlace(address: string): string[] {
  const district = address.match(/[市縣]([^市縣\d\s]{1,3})區/)?.[1] ?? address.match(/(\p{Script=Han}{2})區/u)?.[1];
  const rest = address.replace(/^.*?區/, '').replace(/^[^\d\s]{1,4}里(?=\S)/, '');
  const road = rest.match(/^[^\d\s]{1,6}?(?:大道|路|街)(?:[一二三四五六七八九十]段)?/)?.[0]
    ?? rest.match(/觀光夜市/)?.[0];
  return [district, road].filter((s): s is string => !!s);
}

/** 站外搜尋「別人怎麼寫這家店」：店名＋行政區＋路名。只給連結，不抓、不存搜尋結果。 */
export function shopSearchUrl(name: string, address: string): string {
  const core = searchName(name);
  // 單一詞的店名用引號鎖定；夾雜空白或符號的店名寫法不一，鎖定反而搜不到
  const exact = /^[\p{L}\p{N}]+$/u.test(core) ? `"${core}"` : core;
  const q = [exact, ...searchPlace(address), '食記'].join(' ');
  return `https://www.google.com/search?${new URLSearchParams({ q })}`;
}
