import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Category } from "../src/index.js";

describe("Category", () => {
  it("kode kategori bawaan sama dengan benih database", () => {
    const codes = [Category.UNCATEGORIZED, Category.FOOD, Category.SNACK, Category.FUEL, Category.SHOPPING, Category.TOPUP].map(
      (category) => category.code,
    );
    assert.deepEqual(codes, ["uncategorized", "food", "snack", "fuel", "shopping", "topup"]);
  });

  it("isUncategorized hanya benar untuk Belum dikategorikan", () => {
    assert.ok(Category.UNCATEGORIZED.isUncategorized());
    assert.ok(!Category.FUEL.isUncategorized());
  });

  it("equals membandingkan kode", () => {
    assert.ok(new Category("fuel", "Bensin").equals(Category.FUEL));
    assert.ok(!Category.FUEL.equals(Category.FOOD));
  });

  it("menolak kode atau nama kosong", () => {
    assert.throws(() => new Category("", "Bensin"), TypeError);
    assert.throws(() => new Category("fuel", ""), TypeError);
  });
});