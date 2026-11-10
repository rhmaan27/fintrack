import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { AmountParser, Money } from "../src/index.js";

const parser = new AmountParser();

function readRupiah(text) {
  const candidates = parser.parse(text);
  return candidates === null ? null : candidates.map((money) => money.rupiah);
}

describe("AmountParser: nominal yang jelas", () => {
  const CLEAR_CASES = [
    ["5rb", 5000],
    ["5Rb", 5000],
    ["5k", 5000],
    ["5K", 5000],
    ["5 ribu", 5000],
    ["5 k", 5000],
    ["5.000", 5000],
    ["5,000", 5000],
    ["5000", 5000],
    ["50.000", 50000],
    ["1.500.000", 1500000],
    ["1,5jt", 1500000],
    ["1.5jt", 1500000],
    ["2,5juta", 2500000],
    ["5.5k", 5500],
    ["1.1k", 1100],
    ["0,5rb", 500],
    ["Rp50.000", 50000],
    ["rp 50.000", 50000],
    ["Rp.50.000", 50000],
    ["  50rb  ", 50000],
    ["0", 0],
    ["0rb", 0],
  ];

  for (const [text, expected_rupiah] of CLEAR_CASES) {
    it(`membaca "${text}" sebagai ${expected_rupiah}`, () => {
      assert.deepEqual(readRupiah(text), [expected_rupiah]);
    });
  }

  it("mengembalikan objek Money", () => {
    assert.ok(parser.parse("5rb")[0] instanceof Money);
  });
});

describe("AmountParser: nominal ambigu", () => {
  it('"2.500rb" mengembalikan dua kandidat, yang kecil lebih dulu', () => {
    assert.deepEqual(readRupiah("2.500rb"), [2500, 2500000]);
  });

  it('"1,250jt" juga ambigu', () => {
    assert.deepEqual(readRupiah("1,250jt"), [1250000, 1250000000]);
  });
});

describe("AmountParser: bukan nominal", () => {
  const NOT_AMOUNT_CASES = [
    "", "abc", "rb", "50", "500", "50xx", "5.00", "1,5", "0.500", "0050",
    "1.500,5", "1,500.5", "12.34.567", "1.500.000rb", "1.2345k", "99999999999999999999",
  ];

  for (const text of NOT_AMOUNT_CASES) {
    it(`"${text}" menghasilkan null`, () => {
      assert.equal(parser.parse(text), null);
    });
  }

  it("melempar TypeError bila masukan bukan string", () => {
    for (const invalid_value of [null, undefined, 5000]) {
      assert.throws(() => parser.parse(invalid_value), TypeError);
    }
  });
});