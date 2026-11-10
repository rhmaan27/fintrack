// bilangan bulat rupiah menjadi teks, misalnya 300000 menjadi "Rp300.000"
const number_format = new Intl.NumberFormat("id-ID");

export function formatRupiah(amount) {
  if (!Number.isInteger(amount)) {
    throw new RangeError("Uang harus bilangan bulat rupiah.");
  }
  return `Rp${number_format.format(amount)}`;
}