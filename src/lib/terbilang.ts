/**
 * Helper to convert numerical amounts to Indonesian words ("Terbilang").
 * Example: 476143 -> "Empat Ratus Tujuh Puluh Enam Ribu Seratus Empat Puluh Tiga Rupiah"
 */
export function terbilang(n: number): string {
  if (isNaN(n) || n === null || n === undefined) return '';
  const num = Math.floor(Math.abs(n));
  if (num === 0) return 'Nol Rupiah';

  const satuan = [
    '',
    'Satu',
    'Dua',
    'Tiga',
    'Empat',
    'Lima',
    'Enam',
    'Tujuh',
    'Delapan',
    'Sembilan',
    'Sepuluh',
    'Sebelas',
  ];

  function toWords(x: number): string {
    if (x < 12) {
      return satuan[x];
    } else if (x < 20) {
      return toWords(x - 10) + ' Belas';
    } else if (x < 100) {
      return toWords(Math.floor(x / 10)) + ' Puluh' + (x % 10 !== 0 ? ' ' + toWords(x % 10) : '');
    } else if (x < 200) {
      return 'Seratus' + (x - 100 !== 0 ? ' ' + toWords(x - 100) : '');
    } else if (x < 1000) {
      return toWords(Math.floor(x / 100)) + ' Ratus' + (x % 100 !== 0 ? ' ' + toWords(x % 100) : '');
    } else if (x < 2000) {
      return 'Seribu' + (x - 1000 !== 0 ? ' ' + toWords(x - 1000) : '');
    } else if (x < 1000000) {
      return (
        toWords(Math.floor(x / 1000)) +
        ' Ribu' +
        (x % 1000 !== 0 ? ' ' + toWords(x % 1000) : '')
      );
    } else if (x < 1000000000) {
      return (
        toWords(Math.floor(x / 1000000)) +
        ' Juta' +
        (x % 1000000 !== 0 ? ' ' + toWords(x % 1000000) : '')
      );
    } else if (x < 1000000000000) {
      return (
        toWords(Math.floor(x / 1000000000)) +
        ' Miliar' +
        (x % 1000000000 !== 0 ? ' ' + toWords(x % 1000000000) : '')
      );
    } else {
      return (
        toWords(Math.floor(x / 1000000000000)) +
        ' Triliun' +
        (x % 1000000000000 !== 0 ? ' ' + toWords(x % 1000000000000) : '')
      );
    }
  }

  const result = toWords(num).trim();
  return `${result} Rupiah`;
}
