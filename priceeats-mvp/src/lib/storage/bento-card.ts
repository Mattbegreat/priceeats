/** 分享圖：俯視的便當盒 (1080×1350)。只放餐名、價格、店名、步行分鐘、出發地、預算、站名 */
const GREEN = '#073F31', GOLD = '#F2B829', RED = '#C8281E', WHITE = '#FFFFFF';
export function drawBentoCard(
  canvas: HTMLCanvasElement,
  card: { name: string; price: number; shop: string; walk: number; from: string; budget: number },
  paper?: CanvasImageSource,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.width = 1080;
  canvas.height = 1350;

  const font = (size: number) => {
    ctx.font = `800 ${size}px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif`;
  };
  function box(x: number, y: number, w: number, h: number, r: number) {
    ctx!.beginPath();
    ctx!.moveTo(x + r, y);
    ctx!.arcTo(x + w, y, x + w, y + h, r);
    ctx!.arcTo(x + w, y + h, x, y + h, r);
    ctx!.arcTo(x, y + h, x, y, r);
    ctx!.arcTo(x, y, x + w, y, r);
    ctx!.closePath();
  }
  function wrap(text: string, width: number) {
    const lines: string[] = [];
    let line = '';
    // 英數字整個詞不拆開
    for (const word of text.match(/[A-Za-z0-9]+|\s|[\s\S]/gu) ?? []) {
      for (const part of ctx!.measureText(word).width > width ? Array.from(word) : [word]) {
        if (line && ctx!.measureText(line + part).width > width) {
          lines.push(line.trim());
          line = part.trim();
        } else line += part;
      }
    }
    if (line.trim()) lines.push(line.trim());
    return lines;
  }
  /** 置中寫在 (cx, cy)：先縮字換行，最小字級還放不下才用刪節號 */
  function put(text: string, cx: number, cy: number, width: number, max: number, min: number, rows = 1, color = GREEN) {
    let size = max;
    font(size);
    let lines = wrap(text, width);
    while (lines.length > rows && size > min) {
      size = Math.max(min, size - 4);
      font(size);
      lines = wrap(text, width);
    }
    if (lines.length > rows) {
      lines = lines.slice(0, rows);
      const last = Array.from(lines[rows - 1]);
      while (last.length && ctx!.measureText(last.join('') + '…').width > width) last.pop();
      lines[rows - 1] = last.join('') + '…';
    }
    ctx!.fillStyle = color;
    const gap = size * 1.22;
    lines.forEach((s, i) => ctx!.fillText(s, cx, cy + (i - (lines.length - 1) / 2) * gap, width));
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 0, 1080, 1350);
  // 底紋是當天盒蓋的包裝；標題與落款放在白紙條上，像腰封
  if (paper) ctx.drawImage(paper, 0, 0, 1080, 1350);
  for (const [y, h] of [[70, 156], [1160, 146]]) {
    ctx.fillStyle = WHITE;
    ctx.fillRect(0, y, 1080, h);
    ctx.fillStyle = GREEN;
    ctx.fillRect(0, y - 8, 1080, 8);
    ctx.fillRect(0, y + h, 1080, 8);
  }

  put('今天開到這一盒', 540, 148, 960, 96, 60);

  // 盒身與格線
  ctx.fillStyle = GREEN;
  box(60, 260, 960, 880, 84);
  ctx.fill();
  ctx.fillStyle = WHITE;
  box(88, 288, 904, 536, 58);
  ctx.fill();
  put(card.name, 540, 578, 800, 148, 72, 3);

  const cells = [88, 394, 700];
  cells.forEach((x, i) => {
    ctx.fillStyle = i === 0 ? GOLD : WHITE;
    box(x, 846, 292, 266, 46);
    ctx.fill();
  });
  put('價格', 234, 892, 250, 34, 30);
  put('$' + card.price, 234, 1000, 256, 108, 56);
  put('店名', 540, 892, 250, 34, 30);
  put(card.shop, 540, 1000, 256, 50, 34, 3);
  put('步行', 846, 892, 250, 34, 30);
  put(card.walk + ' 分', 846, 1000, 256, 92, 48);

  // 右上角的印章
  ctx.save();
  ctx.translate(880, 284);
  ctx.rotate(0.21);
  ctx.fillStyle = WHITE;
  box(-150, -58, 300, 116, 22);
  ctx.fill();
  ctx.strokeStyle = RED;
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.lineWidth = 3;
  box(-136, -44, 272, 88, 14);
  ctx.stroke();
  put('預算合格', 0, 3, 240, 56, 40, 1, RED);
  ctx.restore();

  put('食價登錄 priceeats.pages.dev', 540, 1206, 960, 48, 32);
  put(`${card.from}出發，${card.budget} 元內`, 540, 1266, 960, 38, 28);
}
