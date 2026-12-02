"use client";

import React, { useEffect, useState, useRef, use } from 'react';
import { supabase } from '@/lib/supabase';
import { PayslipRecord, Profile } from '@/types';
import { PayslipPaperDocument } from '@/components/admin/PayslipPaperDocument';
import { toJpeg } from 'html-to-image';

interface SlipPageProps {
  params: Promise<{ id: string }>;
}

export default function SlipViewPage({ params }: SlipPageProps) {
  const resolvedParams = use(params);
  const slipIdOrUuid = resolvedParams.id;

  const [loading, setLoading] = useState(true);
  const [slip, setSlip] = useState<PayslipRecord | null>(null);
  const [employeeProfile, setEmployeeProfile] = useState<{ full_name?: string; nik?: string } | null>(null);
  const [downloadingJpg, setDownloadingJpg] = useState(false);

  // Fallback PIN verification states if unauthenticated / RLS restricted
  const [needsAuth, setNeedsAuth] = useState(false);
  const [verifyNik, setVerifyNik] = useState('');
  const [verifyPin, setVerifyPin] = useState('');
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyError, setVerifyError] = useState('');

  const documentRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let isMounted = true;

    const loadPayslip = async () => {
      try {
        // 1. Try secure RPC first
        const { data: rpcData, error: rpcError } = await supabase.rpc('get_public_payslip', {
          p_id: slipIdOrUuid,
        });

        if (!rpcError && rpcData && isMounted) {
          setSlip({
            id: rpcData.id,
            period_month: rpcData.period_month,
            period_year: rpcData.period_year,
            period_label: rpcData.period_label,
            data: rpcData.data,
            uploaded_at: rpcData.uploaded_at,
          });
          if (rpcData.full_name || rpcData.nik) {
            setEmployeeProfile({
              nik: rpcData.nik,
              full_name: rpcData.full_name,
            });
          }
          setLoading(false);
          return;
        }

        // 2. Fallback to direct query
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          slipIdOrUuid
        );

        let query = supabase
          .from('payslips')
          .select('*, profiles:profiles!user_id(id, full_name, nik, role, created_at)');

        if (isUuid) {
          query = query
            .eq('user_id', slipIdOrUuid)
            .order('period_year', { ascending: false })
            .order('period_month', { ascending: false })
            .limit(1);
        } else {
          query = query.eq('id', slipIdOrUuid).limit(1);
        }

        const { data, error } = await query;

        if (!isMounted) return;

        if (error || !data || data.length === 0) {
          setNeedsAuth(true);
        } else {
          const item = data[0];
          setSlip(item as PayslipRecord);
          if (item.profiles) {
            setEmployeeProfile(item.profiles as Profile);
          }
        }
      } catch {
        if (isMounted) setNeedsAuth(true);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadPayslip();

    return () => {
      isMounted = false;
    };
  }, [slipIdOrUuid]);

  // Handle employee verification via NIK and PIN
  const handleVerifyUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyLoading(true);
    setVerifyError('');
    try {
      // Find profile by NIK & Passcode
      const { data: profileData, error: profileErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('nik', verifyNik.trim())
        .eq('passcode', verifyPin.trim())
        .single();

      if (profileErr || !profileData) {
        setVerifyError('NIK atau PIN Passcode salah. Silakan coba lagi.');
        setVerifyLoading(false);
        return;
      }

      // Fetch payslip for this employee
      const { data: slipData, error: slipErr } = await supabase
        .from('payslips')
        .select('*')
        .eq('user_id', profileData.id)
        .order('period_year', { ascending: false })
        .order('period_month', { ascending: false })
        .limit(1);

      if (slipErr || !slipData || slipData.length === 0) {
        setVerifyError('Data slip gaji untuk karyawan ini belum tersedia.');
        setVerifyLoading(false);
        return;
      }

      setSlip(slipData[0] as PayslipRecord);
      setEmployeeProfile(profileData as Profile);
      setNeedsAuth(false);
    } catch (err: unknown) {
      setVerifyError(
        (err instanceof Error ? err.message : String(err)) || 'Terjadi kesalahan saat memverifikasi.'
      );
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleDownloadJpg = async () => {
    const targetNode = exportRef.current || documentRef.current;
    if (!targetNode) return;
    setDownloadingJpg(true);
    try {
      const exportWidth = targetNode.offsetWidth || 720;
      const exportHeight = targetNode.scrollHeight || targetNode.offsetHeight;
      const dataUrl = await toJpeg(targetNode, {
        quality: 0.95,
        backgroundColor: '#ffffff',
        pixelRatio: 2,
        width: exportWidth,
        height: exportHeight,
      });
      const link = document.createElement('a');
      const safeNik = employeeProfile?.nik || slip?.nik || 'Karyawan';
      link.download = `Slip_Gaji_${safeNik}.jpg`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Error generating JPG:', err);
      alert('Gagal mendownload gambar slip gaji.');
    } finally {
      setDownloadingJpg(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans py-4 sm:py-8 px-2 sm:px-4">
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #payslip-paper-container,
          #payslip-paper-container * {
            visibility: visible !important;
          }
          #payslip-paper-container {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            box-shadow: none !important;
            border: none !important;
            margin: 0 !important;
            padding: 20px !important;
          }
        }
      `}</style>

      {/* Floating Top Bar */}
      <div className="max-w-2xl mx-auto w-full mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 sm:p-4 rounded-2xl shadow-sm border border-slate-200">
        <div>
          <h2 className="text-sm font-black text-slate-800">Dokumen Slip Gaji Online</h2>
          <p className="text-[11px] text-slate-400 font-medium">
            PT. Senndyt Sarungtangan Kreatif
          </p>
        </div>

        {slip && (
          <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleDownloadJpg}
              disabled={downloadingJpg}
              className="hover-lift bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs py-2 px-3.5 rounded-xl transition shadow-sm flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3.5 h-3.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
              </svg>
              {downloadingJpg ? 'Membuat JPG...' : 'Download JPG'}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="hover-lift bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs py-2 px-3.5 rounded-xl transition shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3.5 h-3.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6.72 13.829c-.24-1.03-1.025-1.83-2.062-2.072M17.28 13.83c.24-1.03 1.025-1.83 2.062-2.072M6 6h12a2 2 0 012 2v6a2 2 0 01-2 2H6a2 2 0 01-2-2V8a2 2 0 012-2zM6 18h12" />
              </svg>
              Cetak / PDF
            </button>
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 flex items-center justify-center">
        {loading ? (
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 text-center space-y-3">
            <div className="w-8 h-8 border-3 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p className="text-xs font-bold text-slate-500">Memuat Dokumen Slip Gaji...</p>
          </div>
        ) : needsAuth ? (
          /* Verification Card */
          <div className="bg-white max-w-md w-full p-6 sm:p-8 rounded-2xl shadow-md border border-slate-200">
            <div className="text-center mb-6">
              <div className="w-12 h-12 bg-orange-50 text-orange-500 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-sm">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-6 h-6">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                </svg>
              </div>
              <h3 className="text-base font-extrabold text-slate-900">Verifikasi Keamanan Slip</h3>
              <p className="text-xs text-slate-400 font-medium mt-1">
                Masukkan NIK dan PIN Passcode 6 angka Anda untuk membuka slip gaji resmi.
              </p>
            </div>

            {verifyError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-bold text-red-600 mb-4">
                {verifyError}
              </div>
            )}

            <form onSubmit={handleVerifyUnlock} className="space-y-4">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
                  Nomor NIK
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: 2007"
                  value={verifyNik}
                  onChange={(e) => setVerifyNik(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
                  PIN Passcode (6 Angka)
                </label>
                <input
                  type="password"
                  required
                  pattern="[0-9]*"
                  maxLength={6}
                  placeholder="••••••"
                  value={verifyPin}
                  onChange={(e) => setVerifyPin(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm font-bold text-center tracking-widest text-slate-900 focus:outline-none focus:border-orange-500"
                />
              </div>

              <button
                type="submit"
                disabled={verifyLoading}
                className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs py-3 rounded-xl transition shadow-md shadow-orange-500/20 active:scale-95 cursor-pointer disabled:opacity-50"
              >
                {verifyLoading ? 'Memverifikasi...' : 'Buka Slip Gaji'}
              </button>
            </form>
          </div>
        ) : slip ? (
          <>
            <div className="w-full">
              <PayslipPaperDocument
                ref={documentRef}
                slip={slip}
                employeeName={employeeProfile?.full_name || slip.data.nama || undefined}
                employeeNik={employeeProfile?.nik || slip.nik}
              />
            </div>

            {/* Off-screen Fixed Desktop Container for Uncropped High-Res JPG Export */}
            <div
              className="fixed left-[-9999px] top-0 pointer-events-none select-none z-[-1]"
              aria-hidden="true"
            >
              <PayslipPaperDocument
                ref={exportRef}
                slip={slip}
                employeeName={employeeProfile?.full_name || slip.data.nama || undefined}
                employeeNik={employeeProfile?.nik || slip.nik}
                exportMode={true}
              />
            </div>
          </>
        ) : (
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 text-center">
            <p className="text-xs font-bold text-slate-500">Data slip gaji tidak ditemukan.</p>
          </div>
        )}
      </div>
    </div>
  );
}
