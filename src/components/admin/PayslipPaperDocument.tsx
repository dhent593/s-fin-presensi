import React from 'react';
import { PayslipRecord } from '@/types';
import { terbilang } from '@/lib/terbilang';
import { formatWibDate } from '@/lib/date';

interface PayslipPaperDocumentProps {
  slip: PayslipRecord;
  employeeName?: string;
  employeeNik?: string;
  signerName?: string;
  printDate?: string;
  isWatermarkVisible?: boolean;
  exportMode?: boolean;
}

const formatNumber = (v: unknown): string => {
  if (v == null || v === '') return '0';
  const num = typeof v === 'number' ? v : Number(v);
  if (isNaN(num)) return '0';
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Math.round(num));
};

export const PayslipPaperDocument = React.forwardRef<HTMLDivElement, PayslipPaperDocumentProps>(
  (
    {
      slip,
      employeeName,
      employeeNik,
      signerName = 'Arif Setiawan',
      printDate,
      isWatermarkVisible = true,
      exportMode = false,
    },
    ref
  ) => {
    const d = slip.data;
    const name = employeeName || d.nama || 'Karyawan';
    const nik = employeeNik || slip.nik || '-';
    const jabatan = d.jabatan || '-';
    const noRekening = d.no_rekening ? String(d.no_rekening) : '-';
    const noWa = d.no_whatsapp ? String(d.no_whatsapp) : '-';

    const todayDate = printDate || formatWibDate(new Date(), {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    const totalBersih = Math.round(Number(d.total_gaji_bersih || 0));
    const terbilangStr = terbilang(totalBersih);

    const upahHarian = Number(d.upah_per_hari || 0);
    const totalMasuk = Number(d.total_masuk || 0);
    const subtotalUpahHarian = upahHarian * totalMasuk;

    const lemburJam = Number(d.total_lembur_jam || 0);
    const upahLemburPerJam = Number(d.upah_lembur_per_jam || 0);
    const gajiLembur = Number(d.gaji_lembur || 0);

    const totalPenerimaan = Number(d.total_gaji_b || d.total_gaji_a || subtotalUpahHarian || 0);
    const potonganAbsenJam = Number(d.potongan_masuk_jam || 0);
    const potonganAbsen = Number(d.potongan || 0);
    const potonganLain = Number(d.potongan_lain_lain || 0);
    const totalPotongan = potonganAbsen + potonganLain;

    return (
      <div
        ref={ref}
        id={exportMode ? undefined : 'payslip-paper-container'}
        className={
          exportMode
            ? 'relative bg-white text-slate-900 p-10 w-[720px] border border-slate-200 font-sans text-xs select-none'
            : 'relative bg-white text-slate-900 p-4 sm:p-10 w-full max-w-2xl mx-auto border border-slate-200 shadow-sm rounded-xl font-sans text-xs select-none'
        }
        style={{ minHeight: '680px' }}
      >
        {/* Subtle Watermark */}
        {isWatermarkVisible && (
          <div
            className="absolute inset-0 flex items-center justify-center pointer-events-none select-none opacity-[0.035] overflow-hidden"
            aria-hidden="true"
          >
            <span
              className={`${
                exportMode ? 'text-9xl' : 'text-7xl sm:text-9xl'
              } font-black tracking-widest text-slate-900 rotate-[-25deg]`}
            >
              S-FIN
            </span>
          </div>
        )}

        {/* ═══ KOP SURAT ═══ */}
        <div
          className={`flex justify-between items-start gap-2 pb-4 border-b-2 border-slate-800 ${
            exportMode ? 'flex-row' : 'flex-col sm:flex-row'
          }`}
        >
          <div className="min-w-0">
            <h1
              className={`${
                exportMode ? 'text-lg' : 'text-sm sm:text-lg'
              } font-black text-slate-900 tracking-tight uppercase`}
            >
              PT. SENNDYT SARUNGTANGAN KREATIF
            </h1>
            <p className="text-[11px] text-slate-500 font-medium leading-tight mt-0.5">
              Jl. Pasar Turi RT 05, Sidomulyo, Bambanglipuro, Bantul, D.I. Yogyakarta
            </p>
          </div>
          <div className={`${exportMode ? 'text-right' : 'text-left sm:text-right'} shrink-0`}>
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">
              Slip Gaji Karyawan
            </p>
            <p className="text-[10px] text-slate-500 font-semibold mt-0.5">
              Tanggal Cetak: <span className="font-bold text-slate-800">{todayDate}</span>
            </p>
          </div>
        </div>

        {/* ═══ JUDUL DOKUMEN ═══ */}
        <div className="text-center my-4">
          <h2
            className={`${
              exportMode ? 'text-base' : 'text-sm sm:text-base'
            } font-black tracking-wider uppercase text-slate-900`}
          >
            SLIP PENERIMAAN GAJI
          </h2>
        </div>

        {/* ═══ METADATA KARYAWAN BOX ═══ */}
        <div
          className={`border border-slate-200 bg-slate-50/60 rounded-lg ${
            exportMode ? 'p-3.5 grid-cols-2' : 'p-3 sm:p-3.5 grid-cols-1 sm:grid-cols-2'
          } mb-5 grid gap-x-6 gap-y-1 text-[11px]`}
        >
          <div className="space-y-1">
            <div className="grid grid-cols-12">
              <span className="col-span-5 text-slate-500 font-semibold">NIK</span>
              <span className="col-span-1 text-slate-400">:</span>
              <span className="col-span-6 font-bold text-slate-900 break-all">{nik}</span>
            </div>
            <div className="grid grid-cols-12">
              <span className="col-span-5 text-slate-500 font-semibold">Nama Karyawan</span>
              <span className="col-span-1 text-slate-400">:</span>
              <span className="col-span-6 font-extrabold text-slate-900 uppercase break-words">
                {name}
              </span>
            </div>
            <div className="grid grid-cols-12">
              <span className="col-span-5 text-slate-500 font-semibold">Jabatan</span>
              <span className="col-span-1 text-slate-400">:</span>
              <span className="col-span-6 font-bold text-slate-900 uppercase break-words">
                {jabatan}
              </span>
            </div>
          </div>
          <div className="space-y-1">
            <div className="grid grid-cols-12">
              <span className="col-span-5 text-slate-500 font-semibold">No. Rekening</span>
              <span className="col-span-1 text-slate-400">:</span>
              <span className="col-span-6 font-bold text-slate-900 break-all">{noRekening}</span>
            </div>
            <div className="grid grid-cols-12">
              <span className="col-span-5 text-slate-500 font-semibold">No. WhatsApp</span>
              <span className="col-span-1 text-slate-400">:</span>
              <span className="col-span-6 font-bold text-slate-900 break-all">{noWa}</span>
            </div>
            <div className="grid grid-cols-12">
              <span className="col-span-5 text-slate-500 font-semibold">Status Bayar</span>
              <span className="col-span-1 text-slate-400">:</span>
              <span className="col-span-6 font-black text-emerald-600">Transfer</span>
            </div>
          </div>
        </div>

        {/* ═══ TABEL DUA KOLOM: PENERIMAAN & POTONGAN ═══ */}
        <div
          className={`grid ${
            exportMode ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'
          } gap-6 mb-5 text-[11px]`}
        >
          {/* Kolom Kiri: Penerimaan / Pendapatan */}
          <div
            className={`flex flex-col justify-between ${
              exportMode
                ? 'border-r border-slate-200 pr-4'
                : 'border-b sm:border-b-0 sm:border-r border-slate-200 pb-4 sm:pb-0 sm:pr-4'
            }`}
          >
            <div>
              <div className="border-b-2 border-slate-800 pb-1 mb-2.5">
                <h3 className="font-black text-slate-900 tracking-wider uppercase text-[11px]">
                  PENERIMAAN / PENDAPATAN
                </h3>
              </div>
              <div className="space-y-1.5">
                {d.gaji_pokok != null && Number(d.gaji_pokok) > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">Gaji Pokok</span>
                    <span className="font-bold text-slate-800">
                      Rp {formatNumber(d.gaji_pokok)}
                    </span>
                  </div>
                )}
                {upahHarian > 0 && (
                  <>
                    <div className="flex justify-between text-slate-600">
                      <span>Upah Harian ({formatNumber(upahHarian)}/Hari)</span>
                      <span className="font-semibold text-slate-700">x {totalMasuk} hari</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Subtotal Upah Harian</span>
                      <span className="font-bold text-slate-800">
                        Rp {formatNumber(subtotalUpahHarian)}
                      </span>
                    </div>
                  </>
                )}
                {gajiLembur > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">
                      Lembur ({lemburJam} Jam @ {formatNumber(upahLemburPerJam)})
                    </span>
                    <span className="font-bold text-slate-800">Rp {formatNumber(gajiLembur)}</span>
                  </div>
                )}
                {d.premi != null && Number(d.premi) > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">Premi</span>
                    <span className="font-bold text-slate-800">Rp {formatNumber(d.premi)}</span>
                  </div>
                )}
                {d.tunjangan != null && Number(d.tunjangan) > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">Tunjangan</span>
                    <span className="font-bold text-slate-800">
                      Rp {formatNumber(d.tunjangan)}
                    </span>
                  </div>
                )}
                {d.upah_borongan != null && Number(d.upah_borongan) > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">Upah Borongan</span>
                    <span className="font-bold text-slate-800">
                      Rp {formatNumber(d.upah_borongan)}
                    </span>
                  </div>
                )}
                {d.over_target != null && Number(d.over_target) > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">Over Target</span>
                    <span className="font-bold text-slate-800">
                      Rp {formatNumber(d.over_target)}
                    </span>
                  </div>
                )}
                {d.lain_lain != null && Number(d.lain_lain) > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">Lain-lain</span>
                    <span className="font-bold text-slate-800">Rp {formatNumber(d.lain_lain)}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2 mt-3 border-t border-dashed border-slate-300 flex justify-between items-center font-black text-slate-900">
              <span>Total Penerimaan (A)</span>
              <span>Rp {formatNumber(totalPenerimaan)}</span>
            </div>
          </div>

          {/* Kolom Kanan: Potongan Gaji */}
          <div className="flex flex-col justify-between sm:pl-2">
            <div>
              <div className="border-b-2 border-slate-800 pb-1 mb-2.5">
                <h3 className="font-black text-slate-900 tracking-wider uppercase text-[11px]">
                  POTONGAN GAJI
                </h3>
              </div>
              <div className="space-y-1.5">
                {potonganAbsen > 0 ? (
                  <div className="flex justify-between">
                    <span className="text-slate-600">
                      Potongan Absen {potonganAbsenJam > 0 ? `(${potonganAbsenJam} Jam)` : ''}
                    </span>
                    <span className="font-bold text-slate-800">
                      Rp {formatNumber(potonganAbsen)}
                    </span>
                  </div>
                ) : (
                  <div className="flex justify-between text-slate-400 italic">
                    <span>Potongan Absen</span>
                    <span>Rp 0</span>
                  </div>
                )}
                {potonganLain > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">Potongan Lain-lain</span>
                    <span className="font-bold text-slate-800">
                      Rp {formatNumber(potonganLain)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2 mt-3 border-t border-dashed border-slate-300 flex justify-between items-center font-black text-slate-900">
              <span>Total Potongan (B)</span>
              <span>Rp {formatNumber(totalPotongan)}</span>
            </div>
          </div>
        </div>

        {/* ═══ TOTAL GAJI BERSIH HIGHLIGHT BOX ═══ */}
        <div
          className={`bg-sky-50/80 border border-sky-200 rounded-lg p-3 sm:p-3.5 mb-5 flex ${
            exportMode
              ? 'flex-row justify-between items-center'
              : 'flex-col sm:flex-row justify-between sm:items-center'
          } gap-1.5`}
        >
          <span
            className={`${
              exportMode ? 'text-sm' : 'text-xs sm:text-sm'
            } font-black text-slate-900 tracking-wide`}
          >
            TOTAL GAJI BERSIH (A - B)
          </span>
          <span
            className={`${
              exportMode ? 'text-lg' : 'text-base sm:text-lg'
            } font-black text-sky-700`}
          >
            Rp {formatNumber(totalBersih)}
          </span>
        </div>

        {/* Terbilang */}
        <div className="mb-8">
          <p className="text-[11px] text-slate-600 italic">
            <span className="font-bold not-italic text-slate-700">Terbilang:</span> {terbilangStr}
          </p>
        </div>

        {/* ═══ TANDA TANGAN ═══ */}
        <div className="grid grid-cols-2 gap-4 text-center text-[11px] mb-8">
          <div className="flex flex-col justify-between h-24">
            <p className="text-slate-600 font-semibold">Penerima,</p>
            <p className="font-black text-slate-900 uppercase underline tracking-wider">
              {name}
            </p>
          </div>
          <div className="flex flex-col justify-between h-24">
            <div>
              <p className="text-slate-600 font-semibold">Bantul, {todayDate}</p>
              <p className="text-slate-600 font-semibold">HRD / Finance PT. Senndyt,</p>
            </div>
            <p className="font-black text-slate-900 underline tracking-wider">{signerName}</p>
          </div>
        </div>

        {/* ═══ GARIS GUNTING POTONG ═══ */}
        <div className="relative pt-2 border-t border-dashed border-slate-300 text-center">
          <span
            className={`inline-flex items-center justify-center gap-1 bg-white px-2 text-[9px] text-slate-400 font-medium -translate-y-4 ${
              exportMode ? 'whitespace-nowrap' : 'sm:whitespace-nowrap'
            }`}
          >
            <span>✂</span> Gunting disini (Simpan lembaran ini sebagai bukti resmi penerimaan gaji)
          </span>
        </div>
      </div>
    );
  }
);

PayslipPaperDocument.displayName = 'PayslipPaperDocument';
