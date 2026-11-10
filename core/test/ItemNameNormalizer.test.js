import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ItemNameNormalizer } from "../src/index.js";

const normalizer = new ItemNameNormalizer();

describe("ItemNameNormalizer", () => {
  const CASES = [
    ["BENSIN", "bensin"],
    ["  makan   siang ", "makan siang"],
    ["es\tteh", "es teh"],
    ["isi bensin", "bensin"],
    ["bensin", "bensin"],
    ["beli sepatu baru", "sepatu baru"],
    ["bayar listrik", "listrik"],
    ["isi pertamax", "pertamax"],
    ["isi", "isi"],
    ["isi isi", "isi"],
    ["", ""],
    ["   ", ""],
  ];

  for (const [raw_name, expected_name] of CASES) {
    it(`"${raw_name}" menjadi "${expected_name}"`, () => {
      assert.equal(normalizer.normalize(raw_name), expected_name);
    });
  }

  it("memakai daftar kata kerja yang diberikan", () => {
    const custom_normalizer = new ItemNameNormalizer(["traktir"]);
    assert.equal(custom_normalizer.normalize("traktir makan"), "makan");
    assert.equal(custom_normalizer.normalize("isi bensin"), "isi bensin");
  });

  it("melempar TypeError bila masukan bukan string", () => {
    assert.throws(() => normalizer.normalize(null), TypeError);
  });
});