import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Category, CategoryResolver } from "../src/index.js";

const resolver = CategoryResolver.createDefault();

describe("CategoryResolver: kamus awal", () => {
  const CASES = [
    ["bensin", Category.FUEL],
    ["pertamax", Category.FUEL],
    ["pertalite", Category.FUEL],
    ["makan siang", Category.FOOD],
    ["jajan", Category.SNACK],
    ["sepatu baru", Category.SHOPPING],
    ["topup game", Category.TOPUP],
    ["top up", Category.TOPUP],
    ["e-wallet", Category.TOPUP],
    ["bensin makan", Category.FUEL],
    ["galon", Category.UNCATEGORIZED],
    ["ayam geprek 2 porsi", Category.UNCATEGORIZED],
    ["", Category.UNCATEGORIZED],
  ];

  for (const [item_name, expected_category] of CASES) {
    it(`"${item_name}" masuk ${expected_category.name}`, () => {
      assert.ok(resolver.resolve(item_name).equals(expected_category));
    });
  }
});

describe("CategoryResolver: kamus sendiri", () => {
  it("memakai kamus yang diberikan", () => {
    const custom_resolver = new CategoryResolver(new Map([["kopi", Category.SNACK]]));
    assert.ok(custom_resolver.resolve("kopi susu").equals(Category.SNACK));
    assert.ok(custom_resolver.resolve("bensin").isUncategorized());
  });

  it("tidak terpengaruh perubahan Map asli setelah dibuat", () => {
    const original_map = new Map([["kopi", Category.SNACK]]);
    const custom_resolver = new CategoryResolver(original_map);
    original_map.set("bensin", Category.FUEL);
    assert.ok(custom_resolver.resolve("bensin").isUncategorized());
  });

  it("melempar TypeError bila masukan bukan string", () => {
    assert.throws(() => resolver.resolve(undefined), TypeError);
  });
});