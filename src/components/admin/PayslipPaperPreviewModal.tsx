"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { toJpeg } from 'html-to-image';
import { PayslipRecord } from '@/types';
import { PayslipPaperDocument } from './PayslipPaperDocument';
import { generateWhatsAppMessage } from '@/lib/payslipMessage';

const emptySubscribe = () => () => {};

interface PayslipPaperPreviewModalProps {
  isOpen: boolean;
  slip: PayslipRecord | null;
  employeeName?: string;
  employeeNik?: string;
  onClose: () => void;
  signerName: string;
  onSignerNameChange: (name: string) => void;
}

export const PayslipPaperPreviewModal: React.FC<PayslipPaperPreviewModalProps> = ({
  isOpen,
  slip,
  employeeName,
  employeeNik,
  onClose,
  signerName,
  onSignerNameChange,
}) => {
  const documentRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const [downloadingJpg, setDownloadingJpg] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState(false);

  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !slip || !isClient) return null;

  const publicUrl = `https://s-fin.vercel.app/slip/${slip.user_id || slip.id}`;

  const handleCopyWhatsApp = async () => {
    const text = generateWhatsAppMessage(slip, employeeName || slip.data.nama || 'Karyawan', publicUrl);
    try {
      await navigator.clipboard.writeText(text);
      setCopyFeedback(true);
      setTimeout(() => setCopyFeedback(false), 2500);
    } catch {
      alert('Gagal menyalin teks ke clipboard.');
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
        pixelRatio: 2, // High resolution (1440px wide)
        width: exportWidth,
        height: exportHeight,
      });
      const link = document.createElement('a');
      const safeNik = employeeNik || slip.nik || 'Karyawan';
      link.download = `Slip_Gaji_${safeNik}_${slip.period_month}_${slip.period_year}.jpg`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Error generating JPG:', err);
      alert('Gagal mendownload JPG slip gaji.');
    } finally {
      setDownloadingJpg(false);
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return createPortal(
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[999] flex items-center justify-center p-2.5 sm:p-5 bg-slate-900/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau Dokumen Slip Gaji"
    >
      {/* Hide surrounding modal chrome when printing */}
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

      <div className="relative w-full max-w-3xl bg-slate-100 rounded-2xl shadow-2xl overflow-hidden border border-slate-200 flex flex-col max-h-[92dvh]">
        {/* Modal Header */}
        <div className="bg-white px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-slate-200 flex items-center justify-between gap-2.5 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold text-slate-800 truncate">
              Pratinjau Dokumen Slip Gaji
            </h3>
            <p className="text-[11px] text-slate-400 font-medium truncate">
              {employeeName || slip.data.nama} (NIK: {employeeNik || slip.nik}) · Periode {slip.period_label} {slip.period_month}/{slip.period_year}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200 transition cursor-pointer shrink-0 flex items-center gap-1 text-xs font-bold"
            aria-label="Tutup"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
            <span>Tutup</span>
          </button>
        </div>

        {/* Toolbar & HRD Signer Setting */}
        <div className="bg-slate-50 px-3.5 sm:px-5 py-2.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs shrink-0">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 whitespace-nowrap shrink-0">
              Ttd HRD:
            </label>
            <input
              type="text"
              value={signerName}
              onChange={(e) => onSignerNameChange(e.target.value)}
              placeholder="Nama HRD / Finance"
              className="flex-1 sm:w-40 bg-white border border-slate-200 px-2.5 py-1 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:border-orange-500"
            />
          </div>

          <div className="grid grid-cols-3 sm:flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="hover-lift bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] sm:text-xs py-1.5 px-2 sm:px-3 rounded-xl transition shadow-sm flex items-center justify-center gap-1 cursor-pointer"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5 shrink-0">
                <path d="M19.005 3.175A11.91 11.91 0 0012.046 0C5.452 0 .093 5.358.09 11.956a11.9 11.9 0 001.608 6.002L0 24l6.204-1.627a11.93 11.93 0 005.838 1.517h.005c6.591 0 11.953-5.36 11.956-11.958a11.89 11.89 0 00-3.5-8.455zm-6.959 18.72h-.004a9.92 9.92 0 01-5.064-1.39l-.363-.216-3.763.987 1.004-3.667-.236-.377a9.927 9.927 0 01-1.52-5.275c.003-5.485 4.468-9.95 9.958-9.95a9.89 9.89 0 017.03 2.915 9.88 9.88 0 012.916 7.032c-.004 5.487-4.47 9.95-9.958 9.95z"/>
              </svg>
              <span className="truncate">{copyFeedback ? 'Tersalin!' : 'Salin WA'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadJpg}
              disabled={downloadingJpg}
              className="hover-lift bg-slate-800 hover:bg-slate-900 text-white font-bold text-[11px] sm:text-xs py-1.5 px-2 sm:px-3 rounded-xl transition shadow-sm flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3.5 h-3.5 shrink-0">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
              </svg>
              <span className="truncate">{downloadingJpg ? 'Proses...' : 'JPG'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrintPdf}
              className="hover-lift bg-orange-500 hover:bg-orange-600 text-white font-bold text-[11px] sm:text-xs py-1.5 px-2 sm:px-3 rounded-xl transition shadow-sm flex items-center justify-center gap-1 cursor-pointer"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3.5 h-3.5 shrink-0">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6.72 13.829c-.24-1.03-1.025-1.83-2.062-2.072M17.28 13.83c.24-1.03 1.025-1.83 2.062-2.072M6 6h12a2 2 0 012 2v6a2 2 0 01-2 2H6a2 2 0 01-2-2V8a2 2 0 012-2zM6 18h12" />
              </svg>
              <span className="truncate">Cetak / PDF</span>
            </button>
          </div>
        </div>

        {/* Scrollable Document Area */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-2.5 sm:p-6 bg-slate-200/60 custom-scrollbar">
          <PayslipPaperDocument
            ref={documentRef}
            slip={slip}
            employeeName={employeeName}
            employeeNik={employeeNik}
            signerName={signerName}
          />
        </div>
      </div>

      {/* Off-screen Fixed Desktop Container for Uncropped High-Res JPG Export */}
      <div
        className="fixed left-[-9999px] top-0 pointer-events-none select-none z-[-1]"
        aria-hidden="true"
      >
        <PayslipPaperDocument
          ref={exportRef}
          slip={slip}
          employeeName={employeeName}
          employeeNik={employeeNik}
          signerName={signerName}
          exportMode={true}
        />
      </div>
    </div>,
    document.body
  );
};
