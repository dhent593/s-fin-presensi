import { PayslipRecord } from '@/types';
import { terbilang } from './terbilang';

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export function formatRupiah(val: number | string | null | undefined): string {
  if (val == null || val === '') return 'Rp 0';
  const num = typeof val === 'number' ? val : Number(val);
  if (isNaN(num)) return 'Rp 0';
  return 'Rp ' + new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Math.round(num));
}

export function generateWhatsAppMessage(
  slip: PayslipRecord,
  employeeName: string,
  slipPublicUrl: string
): string {
  const d = slip.data;
  const monthName = MONTH_NAMES[slip.period_month - 1] || '';
  const periodLabel = slip.period_label || 'Awal';
  const year = slip.period_year;

  const penerimaanLines: string[] = [];
  if (d.gaji_pokok != null && Number(d.gaji_pokok) > 0) {
    penerimaanLines.push(`- Gaji Pokok: ${formatRupiah(d.gaji_pokok)}`);
  }
  if (d.upah_per_hari != null && Number(d.upah_per_hari) > 0) {
    const hari = d.total_masuk != null ? `${d.total_masuk} Hari` : '0 Hari';
    penerimaanLines.push(`- Upah Harian: ${formatRupiah(d.upah_per_hari)}/Hari (x ${hari})`);
    const subtotal = Number(d.upah_per_hari) * Number(d.total_masuk || 0);
    penerimaanLines.push(`- Subtotal Upah Harian: ${formatRupiah(subtotal)}`);
  }
  if (d.gaji_lembur != null && Number(d.gaji_lembur) > 0) {
    const jam = d.total_lembur_jam != null ? ` (${d.total_lembur_jam} Jam)` : '';
    penerimaanLines.push(`- Lembur${jam}: ${formatRupiah(d.gaji_lembur)}`);
  }
  if (d.tunjangan != null && Number(d.tunjangan) > 0) {
    penerimaanLines.push(`- Tunjangan: ${formatRupiah(d.tunjangan)}`);
  }
  if (d.premi != null && Number(d.premi) > 0) {
    penerimaanLines.push(`- Premi: ${formatRupiah(d.premi)}`);
  }
  if (d.upah_borongan != null && Number(d.upah_borongan) > 0) {
    penerimaanLines.push(`- Upah Borongan: ${formatRupiah(d.upah_borongan)}`);
  }
  if (d.over_target != null && Number(d.over_target) > 0) {
    penerimaanLines.push(`- Over Target: ${formatRupiah(d.over_target)}`);
  }
  if (d.lain_lain != null && Number(d.lain_lain) > 0) {
    penerimaanLines.push(`- Lain-lain: ${formatRupiah(d.lain_lain)}`);
  }
  if (d.total_gaji_b != null && Number(d.total_gaji_b) > 0 && penerimaanLines.length > 2) {
    penerimaanLines.push(`- Total Penerimaan (A): ${formatRupiah(d.total_gaji_b)}`);
  } else if (d.total_gaji_a != null && Number(d.total_gaji_a) > 0 && penerimaanLines.length > 2) {
    penerimaanLines.push(`- Total Penerimaan (A): ${formatRupiah(d.total_gaji_a)}`);
  }

  const potonganLines: string[] = [];
  if (d.potongan != null && Number(d.potongan) > 0) {
    const jam = d.potongan_masuk_jam != null && Number(d.potongan_masuk_jam) > 0 ? ` (${d.potongan_masuk_jam} Jam)` : '';
    potonganLines.push(`- Potongan Kehadiran${jam}: ${formatRupiah(d.potongan)}`);
  }
  if (d.potongan_lain_lain != null && Number(d.potongan_lain_lain) > 0) {
    potonganLines.push(`- Potongan Lain-lain: ${formatRupiah(d.potongan_lain_lain)}`);
  }
  if (potonganLines.length === 0) {
    potonganLines.push(`- Potongan: Rp 0`);
  }

  const totalBersih = Math.round(Number(d.total_gaji_bersih || 0));
  const terbilangText = terbilang(totalBersih);

  const message = [
    `Halo ${employeeName || d.nama || 'Karyawan'},`,
    '',
    `Berikut adalah rincian slip gaji Anda untuk periode ${periodLabel} ${monthName} ${year}:`,
    '',
    'Penerimaan / Pendapatan:',
    ...penerimaanLines,
    '',
    'Potongan Gaji:',
    ...potonganLines,
    '',
    `Total Gaji Bersih: ${formatRupiah(totalBersih)}`,
    `(Terbilang: ${terbilangText})`,
    '',
    'Detail slip gaji online resmi Anda dapat diakses melalui tautan berikut:',
    slipPublicUrl,
    '',
    'Terima kasih,',
    'PT. Senndyt Sarungtangan Kreatif'
  ].join('\n');

  return message;
}
