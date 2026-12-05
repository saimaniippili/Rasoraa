import React, { useMemo, useState } from 'react';
import { ArrowLeft, Printer, QrCode } from 'lucide-react';
import { Link } from 'react-router-dom';

export const TableQrCodesPage: React.FC = () => {
  const [tableCount, setTableCount] = useState(20);
  const tables = useMemo(() => Array.from({ length: tableCount }, (_, index) => 'T' + String(index + 1).padStart(2, '0')), [tableCount]);
  const orderUrl = (table: string) => window.location.origin + '/order?table=' + encodeURIComponent(table);
  const qrImageUrl = (table: string) => 'https://api.qrserver.com/v1/create-qr-code/?size=240x240&format=svg&data=' + encodeURIComponent(orderUrl(table));

  return (
    <main className="min-h-screen bg-[#f5f0e2] px-4 py-8 text-[#26352b] sm:px-8 print:bg-white">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 print:hidden">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-[#31563d]"><ArrowLeft size={17} /> Back to site</Link>
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl bg-[#174f31] px-4 py-2.5 text-sm font-semibold text-white"><Printer size={16} /> Print table QR codes</button>
        </div>
        <header className="max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-[#16836b]"><QrCode size={16} /> Staff QR setup</div>
          <h1 className="mt-3 font-serif text-3xl sm:text-4xl">Table menu QR codes</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#596052]">Print a separate code for each table. Scanning it opens the menu with that table number attached to the order.</p>
        </header>
        <div className="my-6 flex flex-wrap items-end gap-3 rounded-2xl border border-[#ded2b7] bg-white/60 p-4 print:hidden">
          <label className="text-xs font-semibold">Number of tables
            <input type="number" min={1} max={60} value={tableCount} onChange={(event) => setTableCount(Math.max(1, Math.min(60, Number(event.target.value) || 1)))} className="mt-1.5 block w-32 rounded-lg border border-[#d9cba9] bg-white px-3 py-2.5 text-sm" />
          </label>
          <p className="max-w-xl text-xs leading-relaxed text-[#687060]">Codes use this website’s current address. Deploy the site or use a phone-accessible local network address before printing them for guests.</p>
        </div>
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 print:grid-cols-4 print:gap-3" aria-label="Printable table QR codes">
          {tables.map((table) => (
            <article key={table} className="break-inside-avoid rounded-2xl border border-[#ded2b7] bg-white p-3 text-center shadow-sm print:rounded-none print:border-black print:shadow-none">
              <h2 className="font-serif text-lg">{table.replace('T', 'Table ')}</h2>
              <img src={qrImageUrl(table)} alt={'QR code for ' + table} loading="lazy" className="mx-auto my-2 aspect-square w-full max-w-44 object-contain" />
              <p className="break-all text-[9px] leading-tight text-[#596052] print:text-black">{orderUrl(table)}</p>
            </article>
          ))}
        </section>
        <p className="mt-6 text-xs text-[#687060] print:hidden">QR image rendering uses a public QR service. The encoded link contains only the table ID and menu URL.</p>
      </div>
    </main>
  );
};
