/** 從任何首頁進到搜尋表單。首頁改版時只改這一處，測試不要自己找首頁按鈕。 */
export async function openSearchForm(page) {
  const form = page.getByTestId('search-button');
  const advanced = page.getByRole('button', { name: '進階找餐', exact: true });
  await form.or(advanced).first().waitFor({ timeout: 5000 }).catch(() => {
    throw new Error('首頁找不到搜尋表單，也找不到「進階找餐」。首頁入口改了的話，請改 e2e/entry.mjs 的 openSearchForm。');
  });
  if (!(await form.isVisible())) await advanced.click();
  await form.waitFor({ timeout: 5000 });
}
