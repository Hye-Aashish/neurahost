import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { getBranding } from '@/lib/branding';
import { cycleMonths } from '@/lib/billing-cycle';
import { gstLines } from '@/lib/gst';

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireSession(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const order = await db.getOrderById(params.id);
    if (!order) {
      return NextResponse.json({ error: 'Invoice / Order not found' }, { status: 404 });
    }

    if (session.role !== 'admin' && order.userId !== session.id) {
      return NextResponse.json(
        { error: 'Forbidden: You can only download your own invoices' },
        { status: 403 }
      );
    }

    if (order.paymentStatus !== 'paid') {
      return NextResponse.json({ error: 'A tax invoice is issued only for paid orders' }, { status: 409 });
    }

    const seller = await getBranding();
    const taxHtml = gstLines(order.gst18, seller, { gstin: order.gstin, state: order.billingState })
      .map((l) => `<div><span>${l.label}:</span><span>INR ${l.amount.toLocaleString('en-IN')}</span></div>`)
      .join('');
    const invoiceDate = new Date(order.createdAt).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const rowsHtml = order.items
      .map((it) => {
        const lineAmt = it.unitPrice * cycleMonths(it.billingCycle);
        return `
          <tr>
            <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;">
              <strong>${escapeHtml(it.planName)}</strong>
              ${it.domain ? `<div style="font-size:12px;color:#6b7280;">${escapeHtml(it.domain)}</div>` : ''}
            </td>
            <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;">998315</td>
            <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-transform:uppercase;">${escapeHtml(it.billingCycle)}</td>
            <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:right;">INR ${lineAmt.toLocaleString('en-IN')}</td>
          </tr>`;
      })
      .join('');

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Tax Invoice ${escapeHtml(order.invoiceNumber)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #111827; margin: 40px; }
    .box { max-width: 780px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px; padding: 32px; }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #111827; padding-bottom: 16px; margin-bottom: 24px; }
    .grid { display: flex; justify-content: space-between; gap: 24px; margin-bottom: 24px; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 24px; }
    th { text-align: left; padding: 8px; background: #f9fafb; border-bottom: 1px solid #e5e7eb; font-size: 11px; text-transform: uppercase; }
    .totals { max-width: 300px; margin-left: auto; font-size: 13px; }
    .totals div { display: flex; justify-content: space-between; padding: 4px 0; }
    .grand { font-size: 16px; font-weight: bold; color: #b91c1c; border-top: 2px solid #e5e7eb; padding-top: 8px !important; margin-top: 4px; }
  </style>
</head>
<body>
  <div class="box">
    <div class="header">
      <div>
        <h1 style="margin:0;font-size:22px;">${escapeHtml(seller.companyName)}</h1>
        <div style="font-size:12px;color:#6b7280;">GST Tax Invoice / Official Receipt</div>
      </div>
      <div style="text-align:right;font-size:13px;">
        <div><strong>Invoice #:</strong> ${escapeHtml(order.invoiceNumber)}</div>
        <div><strong>Order ID:</strong> ${escapeHtml(order.id)}</div>
        <div><strong>Date:</strong> ${escapeHtml(invoiceDate)}</div>
        <div><strong>Status:</strong> ${escapeHtml(order.paymentStatus.toUpperCase())}</div>
      </div>
    </div>
    <div class="grid">
      <div>
        <div style="font-size:11px;color:#6b7280;text-transform:uppercase;">Supplier</div>
        <strong>${escapeHtml(seller.companyName)}</strong><br />
        ${seller.companyAddress ? `${escapeHtml(seller.companyAddress)}<br />` : ''}
        ${seller.gstin ? `<strong>GSTIN: ${escapeHtml(seller.gstin)}</strong>` : ''}
      </div>
      <div>
        <div style="font-size:11px;color:#6b7280;text-transform:uppercase;">Billed To</div>
        <strong>${escapeHtml(order.userName)}</strong><br />
        ${order.company ? `${escapeHtml(order.company)}<br />` : ''}
        ${order.billingAddress ? `${escapeHtml(order.billingAddress)}<br />` : ''}
        ${order.gstin ? `<strong>GSTIN: ${escapeHtml(order.gstin)}</strong><br />` : ''}
        ${escapeHtml(order.userEmail)}
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th>Service Description</th>
          <th>SAC</th>
          <th>Cycle</th>
          <th style="text-align:right;">Amount</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <div class="totals">
      ${order.discountAmount ? `<div><span>Coupon Discount:</span><span>-INR ${order.discountAmount.toLocaleString('en-IN')}</span></div>` : ''}
      <div><span>Taxable Subtotal:</span><span>INR ${order.subtotal.toLocaleString('en-IN')}</span></div>
      ${taxHtml}
      <div class="grand"><span>Total (${escapeHtml(order.paymentMethod.toUpperCase())}):</span><span>INR ${order.grandTotal.toLocaleString('en-IN')}</span></div>
    </div>
    ${seller.invoiceFooter ? `<p style="font-size:11px;color:#6b7280;margin-top:32px;">${escapeHtml(seller.invoiceFooter)}</p>` : ''}
  </div>
</body>
</html>`;

    const safeFileId = order.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '');
    return new NextResponse(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Disposition': `attachment; filename="Invoice-${safeFileId}.html"`,
        'Cache-Control': 'no-store, private',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Failed to generate invoice' }, { status: 500 });
  }
}

