/**
 * CMS 首頁內容共用排序（home-slides、reviews、booths）。
 *
 * 規則：有 order 者由小到大；缺值排最後；order 相同或兩筆都沒 order 時依 id 遞增，
 * 避免 Windows 與 Linux 讀檔順序不同導致非決定性結果。不修改原陣列。
 */

export interface OrderedEntry {
  id: string;
  data: {
    order?: number;
  };
}

export function sortByOrder<T extends OrderedEntry>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => {
    const orderDiff =
      (a.data.order ?? Number.MAX_SAFE_INTEGER) - (b.data.order ?? Number.MAX_SAFE_INTEGER);
    if (orderDiff !== 0) return orderDiff;
    if (a.id < b.id) return -1;
    if (a.id > b.id) return 1;
    return 0;
  });
}
