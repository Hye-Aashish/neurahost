'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { Modal, smallBtn, smallPrimary } from '@/components/portal-ui';

/** Shows the invoice exactly as the server issues it, so every page prints the same document. */
export default function InvoiceModal({ order, onClose }: { order: { id: string; invoiceNumber: string }; onClose: () => void }) {
  const [html, setHtml] = useState('');
  const [error, setError] = useState('');
  const frame = useRef<HTMLIFrameElement>(null);
  const url = `/api/orders/${encodeURIComponent(order.id)}/invoice`;

  useEffect(() => {
    let current = true;
    fetch(url)
      .then(async (res) => {
        if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'The invoice could not be loaded');
        return res.text();
      })
      .then(
        (text) => current && setHtml(text),
        (err) => current && setError(err.message)
      );
    return () => {
      current = false;
    };
  }, [url]);

  return (
    <Modal title={`Tax invoice ${order.invoiceNumber}`} onClose={onClose} wide>
      {error ? (
        <p role="alert" className="text-sm text-rose-700">{error}</p>
      ) : html ? (
        <>
          <iframe
            ref={frame}
            title={`Invoice ${order.invoiceNumber}`}
            srcDoc={html}
            sandbox="allow-same-origin allow-modals"
            className="w-full h-[60vh] rounded-lg border border-hairline bg-white"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => frame.current?.contentWindow?.print()} className={smallBtn}>
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
            <a href={url} download className={smallPrimary}>
              <Download className="w-3.5 h-3.5" /> Download
            </a>
          </div>
        </>
      ) : (
        <p className="text-sm text-ink-muted">Loading invoice...</p>
      )}
    </Modal>
  );
}
