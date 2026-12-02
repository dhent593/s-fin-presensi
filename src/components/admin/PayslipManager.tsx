"use client";

import React, { useState, useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '@/lib/supabase';
import { PayslipRecord, Profile } from '@/types';
import { formatWibDate } from '@/lib/date';
import { generateWhatsAppMessage, formatRupiah } from '@/lib/payslipMessage';
import { PayslipPaperPreviewModal } from './PayslipPaperPreviewModal';

const emptySubscribe = () => () => {};

export interface PayslipPeriodItem {
  period_month: number;
  period_year: number;
  period_label: string;
  count: number;
  uploaded_at: string;
}

interface PayslipManagerProps {
  payslipFeedback: { success: boolean; message: string } | null;
  payslipMonth: number;
  setPayslipMonth: (m: number) => void;
  payslipYear: number;
  setPayslipYear: (y: number) => void;
  payslipLabel: string;
  setPayslipLabel: (l: string) => void;
  payslipImportLoading: boolean;
  onImportPayslipExcel: (e: React.ChangeEvent<HTMLInputElement>) => void;
  payslipImportProgress: { current: number; total: number } | null;
  payslipLoading: boolean;
  payslipList: PayslipPeriodItem[];
  onRefreshPayslips: () => void;
  deletingPeriod: { month: number; year: number; label: string } | null;
  setDeletingPeriod: (val: { month: number; year: number; label: string } | null) => void;
  onDeletePeriodPayslips: (month: number, year: number, label: string) => void;
}

export const PayslipManager: React.FC<PayslipManagerProps> = ({
  payslipFeedback,
  payslipMonth,
  setPayslipMonth,
  payslipYear,
  setPayslipYear,
  payslipLabel,
  setPayslipLabel,
  payslipImportLoading,
  onImportPayslipExcel,
  payslipImportProgress,
  payslipLoading,
  payslipList,
  onRefreshPayslips,
  deletingPeriod,
  setDeletingPeriod,
  onDeletePeriodPayslips,
}) => {
  const monthNames = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];

  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  // Selected period to view in right column
  const [selectedPeriod, setSelectedPeriod] = useState<PayslipPeriodItem | null>(null);
  const [periodPayslips, setPeriodPayslips] = useState<
    (PayslipRecord & { profiles?: Profile | null })[]
  >([]);
  const [loadedPeriodKey, setLoadedPeriodKey] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [refreshCount, setRefreshCount] = useState(0);

  // Signer Name Setting (initialized from localStorage lazily)
  const [signerName, setSignerName] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('payslip_signer_name') || 'Arif Setiawan';
    }
    return 'Arif Setiawan';
  });

  // Preview Modal state
  const [previewSlip, setPreviewSlip] = useState<
    (PayslipRecord & { profiles?: Profile | null }) | null
  >(null);

  // Copy Feedback state
  const [copiedSlipId, setCopiedSlipId] = useState<number | null>(null);

  const handleSignerNameChange = (newName: string) => {
    setSignerName(newName);
    if (typeof window !== 'undefined') {
      localStorage.setItem('payslip_signer_name', newName);
    }
  };

  // Determine active period without triggering cascading state renders
  const activePeriod =
    (selectedPeriod &&
      payslipList.some(
        (p) =>
          p.period_month === selectedPeriod.period_month &&
          p.period_year === selectedPeriod.period_year &&
          p.period_label === selectedPeriod.period_label
      )
      ? selectedPeriod
      : payslipList[0]) || null;

  const activeKey = activePeriod
    ? `${activePeriod.period_year}_${activePeriod.period_month}_${activePeriod.period_label}`
    : null;

  const isPeriodLoading = Boolean(activeKey && loadedPeriodKey !== activeKey);

  // Fetch payslips for the active period asynchronously
  const periodMonth = activePeriod?.period_month;
  const periodYear = activePeriod?.period_year;
  const periodLabel = activePeriod?.period_label;

  useEffect(() => {
    let isMounted = true;
    if (periodMonth === undefined || periodYear === undefined || periodLabel === undefined || !activeKey) {
      return;
    }

    supabase
      .from('payslips')
      .select('*, profiles:profiles!user_id(id, full_name, nik, role)')
      .eq('period_month', periodMonth)
      .eq('period_year', periodYear)
      .eq('period_label', periodLabel)
      .order('id', { ascending: true })
      .then(({ data, error }) => {
        if (!isMounted) return;
        if (error) {
          console.error('Error fetching period payslips:', error);
          setFetchError(error.message || 'Gagal memuat daftar slip gaji.');
          setPeriodPayslips([]);
        } else {
          setFetchError(null);
          setPeriodPayslips((data || []) as (PayslipRecord & { profiles?: Profile | null })[]);
        }
        setLoadedPeriodKey(activeKey);
      });

    return () => {
      isMounted = false;
    };
  }, [periodMonth, periodYear, periodLabel, activeKey, refreshCount]);

  // Filtered by search term
  const filteredPayslips = periodPayslips.filter((slip) => {
    const term = searchTerm.toLowerCase();
    const name = (slip.profiles?.full_name || slip.data.nama || '').toLowerCase();
    const nik = (slip.profiles?.nik || slip.nik || '').toLowerCase();
    const jabatan = (slip.data.jabatan || '').toLowerCase();
    return name.includes(term) || nik.includes(term) || jabatan.includes(term);
  });

  const handleCopyWhatsApp = async (slip: PayslipRecord & { profiles?: Profile | null }) => {
    const employeeName = slip.profiles?.full_name || slip.data.nama || 'Karyawan';
    const publicUrl = `https://s-fin.vercel.app/slip/${slip.user_id || slip.id}`;
    const text = generateWhatsAppMessage(slip, employeeName, publicUrl);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSlipId(slip.id);
      setTimeout(() => setCopiedSlipId(null), 2500);
    } catch {
      alert('Gagal menyalin pesan WhatsApp ke clipboard.');
    }
  };

  const handleSendWhatsApp = (slip: PayslipRecord & { profiles?: Profile | null }) => {
    const employeeName = slip.profiles?.full_name || slip.data.nama || 'Karyawan';
    const publicUrl = `https://s-fin.vercel.app/slip/${slip.user_id || slip.id}`;
    const text = generateWhatsAppMessage(slip, employeeName, publicUrl);
    let phone = slip.data.no_whatsapp ? String(slip.data.no_whatsapp).replace(/[^0-9]/g, '') : '';
    if (phone.startsWith('0')) {
      phone = '62' + phone.slice(1);
    }
    const url = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  return (
    <div className="p-3.5 md:p-5 max-w-7xl w-full flex-1 animate-fade-in">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-5">
        {/* ═══ SISI KIRI (UPLOAD & RIWAYAT PERIODE) ═══ */}
        <div className="lg:col-span-5 flex flex-col gap-3.5 md:gap-4">
          {/* KARTU 1: UPLOAD EXCEL */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-3.5 md:p-4">
            <h3 className="text-sm md:text-base font-bold text-gray-800 mb-1">
              Upload Slip Gaji Karyawan
            </h3>
            <p className="text-xs text-gray-400 mb-3 leading-relaxed">
              Upload file Excel laporan gaji. Sistem otomatis mencocokkan NIK dan menyimpan rincian slip.
            </p>

            {/* Feedback */}
            {payslipFeedback && (
              <div
                className={`p-3 rounded-xl mb-3 text-xs font-bold border ${
                  payslipFeedback.success
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                    : 'bg-red-50 text-red-600 border-red-100'
                }`}
              >
                {payslipFeedback.message}
              </div>
            )}

            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {/* Pilih Bulan */}
                <div>
                  <label className="block text-[9px] font-black text-gray-400 uppercase tracking-wider mb-1">
                    Bulan
                  </label>
                  <select
                    value={payslipMonth}
                    onChange={(e) => setPayslipMonth(Number(e.target.value))}
                    disabled={payslipImportLoading}
                    className="w-full bg-gray-50 border border-gray-200 px-2 py-1.5 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:border-orange-500 cursor-pointer"
                  >
                    {monthNames.map((m, idx) => (
                      <option key={m} value={idx}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Pilih Tahun */}
                <div>
                  <label className="block text-[9px] font-black text-gray-400 uppercase tracking-wider mb-1">
                    Tahun
                  </label>
                  <select
                    value={payslipYear}
                    onChange={(e) => setPayslipYear(Number(e.target.value))}
                    disabled={payslipImportLoading}
                    className="w-full bg-gray-50 border border-gray-200 px-2 py-1.5 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:border-orange-500 cursor-pointer"
                  >
                    {[2024, 2025, 2026, 2027].map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Periode (Awal / Akhir) */}
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-[9px] font-black text-gray-400 uppercase tracking-wider mb-1">
                    Periode
                  </label>
                  <select
                    value={payslipLabel}
                    onChange={(e) => setPayslipLabel(e.target.value)}
                    disabled={payslipImportLoading}
                    className="w-full bg-gray-50 border border-gray-200 px-2 py-1.5 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:border-orange-500 cursor-pointer"
                  >
                    <option value="Awal">Awal (1–15)</option>
                    <option value="Akhir">Akhir (16–End)</option>
                  </select>
                </div>
              </div>

              {/* Tombol Upload Excel */}
              <div>
                <label
                  className={`w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2.5 px-3 rounded-xl transition shadow-md shadow-emerald-600/20 active:scale-95 cursor-pointer flex items-center justify-center gap-2 ${
                    payslipImportLoading ? 'opacity-60 pointer-events-none' : ''
                  }`}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth="2.5"
                    stroke="currentColor"
                    className="w-4 h-4"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
                    />
                  </svg>
                  {payslipImportLoading ? 'Memproses...' : 'Upload Excel (.xlsx)'}
                  <input
                    type="file"
                    accept=".xlsx, .xls"
                    onChange={onImportPayslipExcel}
                    className="hidden"
                    disabled={payslipImportLoading}
                  />
                </label>
              </div>

              {/* Progress Bar */}
              {payslipImportProgress && (
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-[10px] font-bold text-gray-500">
                    <span>Mengunggah data...</span>
                    <span>
                      {payslipImportProgress.current} / {payslipImportProgress.total}
                    </span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="bg-emerald-500 h-1.5 rounded-full transition-all duration-200"
                      style={{
                        width: `${
                          (payslipImportProgress.current / payslipImportProgress.total) * 100
                        }%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* KARTU 2: RIWAYAT PERIODE UPLOAD */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-3.5 md:p-4 flex flex-col flex-1">
            <div className="flex justify-between items-center mb-3">
              <div>
                <h3 className="text-sm font-black text-gray-800 uppercase tracking-wider">
                  Riwayat Periode Gaji
                </h3>
                <p className="text-[10px] text-gray-400 font-medium">
                  Klik periode untuk melihat daftar slip karyawan di sebelah kanan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setLoadedPeriodKey(null);
                  setRefreshCount((c) => c + 1);
                  onRefreshPayslips();
                }}
                className="text-orange-500 hover:text-orange-600 font-extrabold text-[11px] cursor-pointer"
              >
                Refresh
              </button>
            </div>

            {payslipLoading ? (
              <div className="py-8 flex flex-col items-center justify-center">
                <div className="w-8 h-8 border-3 border-orange-500 border-t-transparent rounded-full animate-spin mb-2" />
                <p className="text-xs font-bold text-gray-400">Memuat data...</p>
              </div>
            ) : payslipList.length === 0 ? (
              <div className="py-8 text-center text-gray-400 font-medium text-xs">
                Belum ada slip gaji yang diunggah.
              </div>
            ) : (
              <div className="space-y-2 overflow-y-auto max-h-[360px] custom-scrollbar pr-1">
                {payslipList.map((period) => {
                  const isSelected =
                    activePeriod?.period_month === period.period_month &&
                    activePeriod?.period_year === period.period_year &&
                    activePeriod?.period_label === period.period_label;

                  return (
                    <div
                      key={`${period.period_year}_${period.period_month}_${period.period_label}`}
                      onClick={() => {
                        setSelectedPeriod(period);
                        setFetchError(null);
                      }}
                      className={`flex items-center justify-between p-3 rounded-xl border transition cursor-pointer ${
                        isSelected
                          ? 'bg-orange-50/70 border-orange-300 ring-1 ring-orange-400/30'
                          : 'bg-gray-50 border-gray-100 hover:bg-gray-100/70'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'bg-orange-500 text-white shadow-sm'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth="2"
                            stroke="currentColor"
                            className="w-4 h-4"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z"
                            />
                          </svg>
                        </div>
                        <div className="min-w-0">
                          <p className="font-extrabold text-xs text-gray-900 truncate">
                            {monthNames[period.period_month - 1]} {period.period_year}{' '}
                            <span className="text-orange-600 font-black">— {period.period_label}</span>
                          </p>
                          <p className="text-[10px] text-gray-400 font-medium">
                            {period.count} karyawan · Diunggah{' '}
                            {formatWibDate(period.uploaded_at, {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {isSelected && (
                          <span className="text-[9px] font-black uppercase tracking-wider bg-orange-100 text-orange-700 px-2 py-0.5 rounded-md">
                            Aktif
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeletingPeriod({
                              month: period.period_month,
                              year: period.period_year,
                              label: period.period_label,
                            });
                          }}
                          className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                          title="Hapus semua slip periode ini"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth="2.5"
                            stroke="currentColor"
                            className="w-3.5 h-3.5"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"
                            />
                          </svg>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* ═══ SISI KANAN (LIST NAMA ORANG & AKSI SLIP GAJI) ═══ */}
        <div className="lg:col-span-7 flex flex-col">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-3.5 md:p-4 flex flex-col h-full">
            {/* Header Sisi Kanan */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 pb-3 border-b border-gray-100 mb-3">
              <div className="min-w-0">
                <h3 className="text-sm md:text-base font-extrabold text-gray-800">
                  {activePeriod ? (
                    <>
                      Daftar Slip Gaji —{' '}
                      <span className="text-orange-500">
                        {monthNames[activePeriod.period_month - 1]} {activePeriod.period_year} (
                        {activePeriod.period_label})
                      </span>
                    </>
                  ) : (
                    'Daftar Slip Gaji Karyawan'
                  )}
                </h3>
                <p className="text-[11px] text-gray-400 font-medium">
                  {periodPayslips.length} karyawan terdaftar pada periode ini.
                </p>
              </div>

              {/* Signer Setting Quick Input */}
              <div className="flex items-center justify-between sm:justify-start gap-2 bg-slate-50 border border-slate-200 px-2.5 py-1.5 sm:py-1 rounded-xl w-full sm:w-auto shrink-0">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tight whitespace-nowrap shrink-0">
                  Ttd HRD:
                </span>
                <input
                  type="text"
                  value={signerName}
                  onChange={(e) => handleSignerNameChange(e.target.value)}
                  placeholder="Nama HRD"
                  className="bg-white border border-slate-200 px-2 py-0.5 rounded-lg text-xs font-bold text-slate-800 flex-1 sm:w-32 min-w-0 focus:outline-none focus:border-orange-500"
                  title="Nama penandatangan slip yang akan muncul di dokumen resmi"
                />
              </div>
            </div>

            {/* Filter Search Bar */}
            <div className="mb-3">
              <div className="relative flex items-center">
                <input
                  type="text"
                  placeholder="Cari nama karyawan, NIK, atau jabatan..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-slate-50 border border-gray-200 pl-8 pr-3.5 py-1.5 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:border-orange-500"
                />
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth="2.5"
                  stroke="currentColor"
                  className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
                  />
                </svg>
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="absolute right-3 text-slate-400 hover:text-slate-600 font-extrabold text-xs cursor-pointer"
                  >
                    Batal
                  </button>
                )}
              </div>
            </div>

            {/* Daftar Karyawan */}
            <div className="flex-1 overflow-y-auto max-h-[500px] custom-scrollbar pr-1">
              {isPeriodLoading ? (
                <div className="py-16 flex flex-col items-center justify-center">
                  <div className="w-8 h-8 border-3 border-orange-500 border-t-transparent rounded-full animate-spin mb-2" />
                  <p className="text-xs font-bold text-gray-400">Memuat daftar karyawan...</p>
                </div>
              ) : fetchError ? (
                <div className="py-12 flex flex-col items-center justify-center text-center p-4">
                  <div className="w-10 h-10 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center mb-2.5">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth="2"
                      stroke="currentColor"
                      className="w-5 h-5"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
                      />
                    </svg>
                  </div>
                  <p className="text-xs font-bold text-red-600 mb-1">Gagal memuat data slip gaji</p>
                  <p className="text-[11px] text-gray-400 mb-3 max-w-xs">{fetchError}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setLoadedPeriodKey(null);
                      setRefreshCount((c) => c + 1);
                    }}
                    className="px-3 py-1.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold rounded-xl transition cursor-pointer shadow-sm shadow-orange-500/20 active:scale-95"
                  >
                    Coba Lagi
                  </button>
                </div>
              ) : !activePeriod ? (
                <div className="py-16 text-center text-gray-400 font-bold text-xs">
                  Pilih salah satu periode di sebelah kiri untuk melihat daftar slip karyawan.
                </div>
              ) : filteredPayslips.length === 0 ? (
                <div className="py-16 text-center text-gray-400 font-bold text-xs">
                  {searchTerm
                    ? 'Tidak ditemukan karyawan yang cocok dengan pencarian.'
                    : 'Belum ada data slip karyawan pada periode ini.'}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredPayslips.map((slip) => {
                    const empName = slip.profiles?.full_name || slip.data.nama || 'Karyawan';
                    const nik = slip.profiles?.nik || slip.nik;
                    const jabatan = slip.data.jabatan || 'Staf';
                    const gajiBersih = slip.data.total_gaji_bersih;
                    const isCopied = copiedSlipId === slip.id;

                    return (
                      <div
                        key={slip.id}
                        className="bg-slate-50/70 hover:bg-slate-50 border border-slate-200/80 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 transition"
                      >
                        {/* Kiri: Info Nama & Gaji */}
                        <div className="w-full sm:min-w-0 sm:flex-1">
                          <div className="flex items-center justify-between sm:justify-start gap-2">
                            <p className="font-extrabold text-xs md:text-sm text-gray-900 truncate">
                              {empName}
                            </p>
                            <span className="text-[10px] font-bold text-slate-500 bg-white border border-slate-200 px-1.5 py-0.5 rounded shrink-0">
                              {jabatan}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1 text-[11px]">
                            <span className="text-gray-400 font-medium">NIK: {nik}</span>
                            <span className="text-slate-300">·</span>
                            <span className="text-emerald-700 font-black">
                              Gaji Bersih: {formatRupiah(gajiBersih)}
                            </span>
                          </div>
                        </div>

                        {/* Kanan: Tombol Aksi */}
                        <div className="grid grid-cols-3 sm:flex sm:items-center gap-1.5 w-full sm:w-auto shrink-0">
                          {/* Tombol Salin WA */}
                          <button
                            type="button"
                            onClick={() => handleCopyWhatsApp(slip)}
                            className="hover-lift bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] sm:text-xs font-bold py-1.5 px-2 sm:px-2.5 rounded-xl transition flex items-center justify-center gap-1 cursor-pointer"
                            title="Salin rincian slip untuk dikirim lewat WhatsApp"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5 shrink-0">
                              <path d="M19.005 3.175A11.91 11.91 0 0012.046 0C5.452 0 .093 5.358.09 11.956a11.9 11.9 0 001.608 6.002L0 24l6.204-1.627a11.93 11.93 0 005.838 1.517h.005c6.591 0 11.953-5.36 11.956-11.958a11.89 11.89 0 00-3.5-8.455zm-6.959 18.72h-.004a9.92 9.92 0 01-5.064-1.39l-.363-.216-3.763.987 1.004-3.667-.236-.377a9.927 9.927 0 01-1.52-5.275c.003-5.485 4.468-9.95 9.958-9.95a9.89 9.89 0 017.03 2.915 9.88 9.88 0 012.916 7.032c-.004 5.487-4.47 9.95-9.958 9.95z"/>
                            </svg>
                            <span className="truncate">{isCopied ? 'Tersalin!' : 'Salin WA'}</span>
                          </button>

                          {/* Tombol Kirim WA Langsung */}
                          <button
                            type="button"
                            onClick={() => handleSendWhatsApp(slip)}
                            className="hover-lift bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] sm:text-xs font-bold py-1.5 px-2 sm:px-2.5 rounded-xl transition flex items-center justify-center gap-1 cursor-pointer"
                            title="Buka WhatsApp untuk mengirim pesan"
                          >
                            <span className="truncate">Kirim WA</span>
                          </button>

                          {/* Tombol Preview Slip */}
                          <button
                            type="button"
                            onClick={() => setPreviewSlip(slip)}
                            className="hover-lift bg-slate-900 hover:bg-slate-800 text-white text-[11px] sm:text-xs font-bold py-1.5 px-2 sm:px-2.5 rounded-xl transition flex items-center justify-center gap-1 cursor-pointer"
                            title="Lihat dokumen slip gaji resmi & download PDF/JPG"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3.5 h-3.5 shrink-0">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                            <span className="truncate">Preview</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ═══ MODAL PRATINJAU DOKUMEN SLIP ═══ */}
      <PayslipPaperPreviewModal
        isOpen={Boolean(previewSlip)}
        slip={previewSlip}
        employeeName={previewSlip?.profiles?.full_name || previewSlip?.data.nama || undefined}
        employeeNik={previewSlip?.profiles?.nik || previewSlip?.nik}
        onClose={() => setPreviewSlip(null)}
        signerName={signerName}
        onSignerNameChange={handleSignerNameChange}
      />

      {/* ═══ CONFIRM DELETE PERIOD MODAL ═══ */}
      {deletingPeriod &&
        isClient &&
        createPortal(
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setDeletingPeriod(null);
            }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-6 z-[999]"
            role="dialog"
            aria-modal="true"
          >
            <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl text-center border border-gray-100">
              <div className="w-14 h-14 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth="2.5"
                  stroke="currentColor"
                  className="w-7 h-7"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
                  />
                </svg>
              </div>
              <h3 className="text-lg font-black text-gray-900 mb-2">Hapus Slip Gaji?</h3>
              <p className="text-sm text-gray-500 font-semibold mb-6 leading-relaxed">
                Seluruh slip gaji periode{' '}
                <strong className="text-gray-800">
                  {monthNames[deletingPeriod.month - 1]} {deletingPeriod.year}
                </strong>{' '}
                <span className="text-orange-600 font-bold">({deletingPeriod.label})</span> akan
                dihapus permanen. Karyawan tidak dapat melihat slip ini lagi.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setDeletingPeriod(null)}
                  className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-3 rounded-xl transition cursor-pointer text-sm"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onDeletePeriodPayslips(
                      deletingPeriod.month,
                      deletingPeriod.year,
                      deletingPeriod.label
                    )
                  }
                  className="w-full bg-red-500 hover:bg-red-600 text-white font-bold py-3 rounded-xl transition cursor-pointer shadow-lg shadow-red-500/20 text-sm"
                >
                  Ya, Hapus
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
