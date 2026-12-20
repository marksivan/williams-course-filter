import { describe, expect, it } from "vitest";
import { clampPage, paginate, paginationSummary, visiblePages } from "../../src/lib/pagination";

describe("pagination", () => {
  const items = Array.from({ length: 25 }, (_, index) => index + 1);

  it("returns the first and last pages and clamps out-of-range pages", () => {
    expect(paginate(items, 1, 10)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(paginate(items, 3, 10)).toEqual([21, 22, 23, 24, 25]);
    expect(paginate(items, 9, 10)).toEqual([21, 22, 23, 24, 25]);
    expect(clampPage(0, 25, 10)).toBe(1);
  });

  it("changes the slice when the page size changes", () => {
    expect(paginate(items, 1, 20)).toHaveLength(20);
    expect(paginate(items, 2, 20)).toEqual([21, 22, 23, 24, 25]);
    expect(paginate(items, 1, 50)).toEqual(items);
  });

  it("summarizes the visible range and uses ellipses for large page counts", () => {
    expect(paginationSummary(1, 10, 284, "offerings")).toBe("Showing 1–10 of 284 offerings");
    expect(paginationSummary(29, 10, 284, "offerings")).toBe("Showing 281–284 of 284 offerings");
    expect(visiblePages(1, 29)).toEqual([1, 2, 3, 4, "ellipsis", 29]);
    expect(visiblePages(15, 29)).toEqual([1, "ellipsis", 14, 15, 16, "ellipsis", 29]);
  });
});
