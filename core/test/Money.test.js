import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Money } from "../src/index.js";

describe("Money", () => {
  it("menyimpan bilangan bulat rupiah", () => {
    assert.equal(new Money(50000).rupiah, 50000);
  });

  it("menolak desimal, bukan angka, dan teks", () => {
    for (const invalid_value of [1.5, NaN, Infinity, "5000", null, undefined]) {
      assert.throws(() => new Money(invalid_value), RangeError);
    }
  });

  it("add dan subtract menghasilkan objek baru", () => {
    const money_a = new Money(100000);
    const money_b = new Money(30000);
    assert.equal(money_a.add(money_b).rupiah, 130000);
    assert.equal(money_a.subtract(money_b).rupiah, 70000);
    assert.equal(money_a.rupiah, 100000);
  });

  it("subtract boleh menghasilkan nilai negatif", () => {
    assert.equal(new Money(5000).subtract(new Money(8000)).rupiah, -3000);
  });

  it("equals membandingkan isi, bukan alamat objek", () => {
    assert.notEqual(new Money(5), new Money(5));
    assert.ok(new Money(5).equals(new Money(5)));
    assert.ok(!new Money(5).equals(new Money(6)));
    assert.ok(!new Money(5).equals(5));
  });

  it("isPositive dan isGreaterThan", () => {
    assert.ok(new Money(1).isPositive());
    assert.ok(!new Money(0).isPositive());
    assert.ok(new Money(2).isGreaterThan(new Money(1)));
  });
});