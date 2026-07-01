import { config } from "../config/env.js";

const fmt = (n) => Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatDate = (dateStr) => {
  if (!dateStr) return "";
  try {
    return new Date(dateStr).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
};

const formatShortDate = (dateStr) => {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  } catch {
    return dateStr;
  }
};

export const generateInvoiceHTMLTemplate = (invoice, company, bankDetails, options = {}) => {
  const { signatureBase64 } = options;
  const isRental = invoice.templateType === "rental";
  const isProforma = invoice.templateType === "proforma";

  const sharedCSS = `
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap');
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    
    body {
      font-family: 'Inter', sans-serif;
      color: #334155;
      background: #f1f5f9;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 24px 0;
      gap: 16px;
      min-height: 100vh;
    }
    
    @media print {
      body {
        background: white;
        padding: 0;
        gap: 0;
        display: block;
      }
    }
    
    .page {
      width: 210mm;
      height: 297mm;
      page-break-after: always;
      position: relative;
      overflow: hidden;
      background: white;
      display: flex;
      flex-direction: column;
      padding: 10mm;
    }
    .page:last-child { page-break-after: auto; }
    
    @media print {
      @page { size: A4; margin: 0; }
      .page { page-break-after: always; height: 297mm; width: 210mm; }
      .page:last-child { page-break-after: auto; }
    }

    .watermark {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(0deg);
      opacity: 0.08;
      pointer-events: none;
      z-index: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      width: 90%;
      text-align: center;
    }
    .watermark img {
      width: 550px;
      height: auto;
      margin-bottom: 15px;
      filter: none;
    }
    .watermark-text {
      font-size: 26px;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 2px;
      color: #2563eb;
      white-space: nowrap;
    }
  `;

  const watermarkHtml = company.logo
    ? `
    <div class="watermark">
      <img src="${company.logo}" alt="" />
    </div>
  `
    : `
    <div class="watermark">
      <div class="watermark-text">${company.companyName || "ROBOMIRACLE"}</div>
    </div>
  `;

  if (isRental || isProforma) {
    // Rental / Proforma CSS and HTML
    const r = invoice.rentalDetails || {};
    const t = invoice.totals || {};
    const subtotal = r.basePrice || 0;
    const extraCharge = r.extraBatteryCharge || 0;
    const grandTotal = subtotal + extraCharge;
    const gstRate = r.gstPercentage || 18;
    
    // Reverse calculate subtotal and tax to match unit price and grand total
    const taxableTotal = grandTotal / (1 + gstRate / 100);
    const taxAmount = grandTotal - taxableTotal;

    const documentTitle = isProforma ? "Proforma Invoice" : "Quotation";
    const numberLabel = isProforma ? "Proforma Invoice - Number" : "Quotation - Number";
    const col1Header = isProforma ? "ITEMIZED COSTS" : "Description";
    const col2Header = isProforma ? "Qty" : "Days";
    const col3Header = isProforma ? "UNIT PRICE including gst" : "UNIT PRICE InclGST";

    const rentalCSS = `
      .rental-container {
        display: flex;
        flex-direction: column;
        height: 100%;
        color: #1e293b;
        position: relative;
        z-index: 10;
        background: transparent;
      }
      .rental-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        margin-bottom: 20px;
      }
      .company-details {
        font-size: 11px;
        color: #475569;
        line-height: 1.5;
      }
      .company-name-bold {
        font-size: 14px;
        font-weight: 800;
        color: #0f172a;
        margin-bottom: 4px;
      }
      .gst-text {
        color: #2563eb;
        font-weight: 700;
        margin-top: 6px;
      }
      .quotation-title {
        font-size: 36px;
        font-weight: 900;
        color: #3b82f6;
        text-align: right;
      }
      .info-grid {
        display: flex;
        justify-content: space-between;
        margin-bottom: 24px;
      }
      .customer-box {
        width: 50%;
        border: 1px solid #93c5fd;
        background-color: #eff6ff;
        border-radius: 4px;
      }
      .box-header {
        background-color: #3b82f6;
        color: white;
        font-size: 11px;
        font-weight: 800;
        padding: 4px 12px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }
      .box-content {
        padding: 10px 12px;
        font-size: 12px;
        font-weight: 700;
        color: #1d4ed8;
      }
      .meta-table {
        border-collapse: collapse;
        width: 320px;
      }
      .meta-table th {
        background-color: #93c5fd;
        border: 1px solid #60a5fa;
        color: #1e3a8a;
        font-size: 10px;
        font-weight: 800;
        padding: 5px 8px;
        text-align: center;
        text-transform: uppercase;
      }
      .meta-table td {
        border: 1px solid #93c5fd;
        padding: 6px 8px;
        font-size: 11px;
        text-align: center;
        font-weight: 700;
        color: #334155;
      }
      .prepared-by {
        font-size: 13px;
        font-weight: 700;
        color: #334155;
        margin-top: 14px;
        text-align: right;
      }
      .items-table {
        width: 100%;
        border-collapse: collapse;
        margin-top: 10px;
        border: 1px solid #3b82f6;
      }
      .items-table th {
        background-color: #93c5fd;
        border: 1px solid #3b82f6;
        color: #1e3a8a;
        font-size: 12px;
        font-weight: 800;
        padding: 8px 12px;
        text-align: left;
      }
      .items-table td {
        border: 1px solid #3b82f6;
        padding: 10px 12px;
        vertical-align: top;
        font-size: 12px;
      }
      .item-details-list {
        line-height: 1.8;
        font-size: 13px;
      }
      .item-details-list strong {
        color: #0f172a;
        font-weight: 800;
      }
      .thank-you-row {
        text-align: center;
        font-style: italic;
        color: #475569;
        margin-top: 16px;
        font-size: 12px;
      }
      .totals-section {
        width: 100%;
        border-collapse: collapse;
        margin-top: -1px;
      }
      .totals-section td {
        border: 1px solid #3b82f6;
        padding: 8px 12px;
        font-size: 12px;
      }
      .totals-label {
        font-weight: 800;
        text-transform: uppercase;
        color: #0f172a;
        text-align: right;
      }
      .totals-value {
        font-weight: 800;
        text-align: right;
        color: #0f172a;
        width: 150px;
      }
      .total-bold-row td {
        background-color: #93c5fd;
      }
      .terms-section {
        margin-top: 24px;
        font-size: 10px;
        color: #475569;
        line-height: 1.5;
      }
      .terms-title {
        font-weight: 800;
        color: #0f172a;
        margin-bottom: 4px;
      }
      .bank-details-section {
        margin-top: auto;
        padding-top: 20px;
        font-size: 11px;
        color: #475569;
        line-height: 1.6;
      }
      .bank-details-title {
        font-size: 12px;
        font-weight: 800;
        color: #2563eb;
        margin-bottom: 6px;
        text-transform: uppercase;
      }
      .bank-details-grid {
        display: grid;
        grid-template-columns: 100px 1fr;
      }
      .bank-details-label {
        font-weight: 700;
      }
      .bank-details-value {
        font-weight: 800;
        color: #2563eb;
      }
    `;

    return `<!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>${documentTitle} &mdash; ${invoice.invoiceNo}</title>
      <style>${sharedCSS}</style>
      <style>${rentalCSS}</style>
    </head>
    <body>
      <div class="page">
        ${watermarkHtml}
        <div class="rental-container">
          
          <!-- Header -->
          <div class="rental-header">
            <div>
              ${company.logo ? `<img src="${company.logo}" style="height:50px;width:auto;object-fit:contain;margin-bottom:8px;" alt="Logo" />` : `<div style="font-size:20px;font-weight:900;color:#2563eb;margin-bottom:8px;">ROBOMIRACLE</div>`}
              <div class="company-details">
                <div class="company-name-bold">${company.companyName || "Robomiracle Technologies Private Limited"}</div>
                <div>${company.address || "196, Second floor, Robomiracle Technologies, Tulasi Chambers, Thiruvenkatasamy Rd W, R.S. Puram, Coimbatore, Tamil Nadu 641002"}</div>
                <div>${company.email || "support@robomiracle.com"}</div>
                <div class="gst-text">GST: ${company.gstin || "33AALCR8923K1ZW"}</div>
                <div style="margin-top:4px;">Contact: ${company.phone ? (Array.isArray(company.phone) ? company.phone[0] : company.phone) : "6379982673"}</div>
              </div>
            </div>
            <div>
              <div class="quotation-title" style="color: #3b82f6;">${documentTitle}</div>
              <table class="meta-table" style="margin-top:14px;">
                <thead>
                  <tr>
                    <th>${numberLabel}</th>
                    <th>DATE</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>${invoice.invoiceNo}</td>
                    <td>${formatShortDate(invoice.invoiceDate)}</td>
                  </tr>
                  <tr>
                    <td>&nbsp;</td>
                    <td>&nbsp;</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          
          <!-- Info Grid -->
          <div class="info-grid" style="display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 24px;">
            <div class="customer-box" style="width: 50%;">
              <div class="box-header">Customer Info</div>
              <div class="box-content">${r.customerName || ""}</div>
            </div>
            <div style="font-size: 13px; font-weight: 700; color: #334155; padding-bottom: 4px;">
              Prepared By: ${invoice.preparedBy || "SASIVARANA"}
            </div>
          </div>
          
          <!-- Table of Items -->
          <table class="items-table">
            <thead>
              <tr>
                <th style="width:55%;">${col1Header}</th>
                <th style="width:10%;text-align:center;">${col2Header}</th>
                <th style="width:20%;text-align:right;">${col3Header}</th>
                <th style="width:15%;text-align:right;">AMOUNT</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <div style="font-weight:800;font-size:13px;color:#0f172a;margin-bottom:6px;">${r.productName || ""}</div>
                  <div class="item-details-list">
                    <div><strong>Product :</strong> ${r.productName || ""}</div>
                    <div><strong>Date :</strong> ${formatShortDate(r.rentalDate)}</div>
                    ${isRental ? `
                      <div><strong>Days :</strong> ${r.daysText || "One day"}</div>
                      <div><strong>price :</strong> ${r.basePrice || 0} Rs</div>
                      ${extraCharge > 0 ? `<div><strong>${r.extraBatteryText || "Extra Battery"} :</strong> ${extraCharge} rs</div>` : ""}
                    ` : ""}
                  </div>
                  <div class="thank-you-row">Thank you for your business!</div>
                </td>
                <td style="text-align:center;font-weight:700;padding-top:16px;">${r.daysCount || 1}</td>
                <td style="text-align:right;font-weight:700;padding-top:16px;">${fmt(grandTotal)}</td>
                <td style="text-align:right;font-weight:700;padding-top:16px;">${fmt(grandTotal)}</td>
              </tr>
            </tbody>
          </table>
          
          <!-- Totals -->
          <table class="totals-section">
            <tbody>
              <tr>
                <td style="border-top:none;width:55%;border-bottom:none;border-left:none;"></td>
                <td style="width:30%;" class="totals-label">SUBTOTAL</td>
                <td class="totals-value">₹${fmt(taxableTotal)}</td>
              </tr>
              <tr>
                <td style="border-bottom:none;border-left:none;"></td>
                <td class="totals-label">GST ${gstRate}%</td>
                <td class="totals-value">₹${fmt(taxAmount)}</td>
              </tr>
              <tr class="total-bold-row">
                <td style="border-left:none;border-bottom:none;"></td>
                <td class="totals-label" style="font-weight:900;">TOTAL</td>
                <td class="totals-value" style="font-weight:900;">₹${fmt(grandTotal)}</td>
              </tr>
            </tbody>
          </table>
          
          <!-- Terms -->
          <div class="terms-section">
            <div class="terms-title">Terms and Condition :</div>
            <div>${(invoice.termsAndConditions || (isProforma ? "100% payment must be made through cheque and collected before the event starts." : "A 50% advance payment is required to confirm the order.\\nThe remaining 50%, along with any additional charges, must be settled upon the team's arrival at the venue.")).replace(/\\n/g, "<br>").replace(/\n/g, "<br>")}</div>
          </div>
          
          <!-- Footer Section -->
          <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-top: auto; padding-top: 20px;">
            <!-- Bank Details -->
            <div class="bank-details-section" style="margin-top: 0; padding-top: 0;">
              <div class="bank-details-title">ACCOUNT DETAILS</div>
              <div class="bank-details-grid">
                <div class="bank-details-label">NAME:</div>
                <div class="bank-details-value">${bankDetails.accountName || "Robomiracle Technologies Private Limited"}</div>
                <div class="bank-details-label">ACCOUNT NO:</div>
                <div class="bank-details-value">${bankDetails.accountNo || "9009999909"}</div>
                <div class="bank-details-label">IFSC CODE:</div>
                <div class="bank-details-value">${bankDetails.ifscCode || "KKBK0008666"}</div>
                <div class="bank-details-label">Bank Name:</div>
                <div class="bank-details-value">${bankDetails.bankName || "KOTAK MAHINDRA BANK"}</div>
                <div class="bank-details-label">BRANCH:</div>
                <div class="bank-details-value">${bankDetails.branch || "COIMBATORE"}</div>
              </div>
            </div>
            
            <!-- Signature / Seal -->
            <div style="text-align: center; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; min-width: 160px;">
              <div style="font-size: 10px; color: #475569; margin-bottom: 4px;">for ROBOMIRACLE</div>
              ${signatureBase64 ? `<div style="background:#fff; display:inline-block; border-radius:4px;"><img src="${signatureBase64}" style="height: 110px; width: auto; max-width: 160px; object-fit: contain; display:block; mix-blend-mode: multiply;" alt="Seal & Signature" /></div>` : ""}
              <div style="font-size: 11px; font-weight: 800; color: #0f172a; margin-top: 4px;">Authorised Signatory</div>
            </div>
          </div>

          <div style="text-align:center; font-size:11px; margin-top: auto; padding-top: 15px; font-weight: 500; color: #475569;">
            If you have any questions, please contact ${company.phone ? (Array.isArray(company.phone) ? company.phone[0] : company.phone) : "6379982673"}
          </div>
          
        </div>
      </div>
    </body>
    </html>`;
  } else {
    // Format 2: Tally-style Tax Invoice HTML and CSS
    const details = invoice.taxInvoiceDetails || {};
    const consignee = details.consignee || {};
    const buyer = details.buyer || {};
    const items = details.items || [];
    const totals = invoice.totals || {};
    const roundOff = details.roundOff || 0;
    
    // Reverse calculate rates/taxes for rendering
    let subtotalTaxable = 0;
    const itemsWithCalculations = items.map(rawItem => {
      const item = rawItem.toObject ? rawItem.toObject() : rawItem;
      const quantity = item.quantity || 1;
      const rateExclTax = item.rateExclTax || (item.rateInclTax / (1 + (item.gstRate || 18) / 100));
      const amountExclTax = rateExclTax * quantity * (1 - (item.discountPercentage || 0) / 100);
      subtotalTaxable += amountExclTax;
      return {
        ...item,
        rateExclTax,
        amountExclTax,
      };
    });

    const totalTax = totals.gstAmount || (totals.grandTotal - subtotalTaxable);
    const roundOffDiff = roundOff;
    const finalGrandTotal = totals.grandTotal;

    const taxCSS = `
      .tax-container {
        border: 1px solid #000;
        width: 100%;
        display: flex;
        flex-direction: column;
        font-size: 11px;
        color: #000;
        height: 100%;
        position: relative;
        z-index: 10;
        background: transparent;
      }
      .tax-title {
        text-align: center;
        font-weight: 800;
        font-size: 13px;
        border-bottom: 1px solid #000;
        padding: 4px 0;
        text-transform: uppercase;
      }
      .tax-grid-row {
        display: flex;
        border-bottom: 1px solid #000;
      }
      .tax-grid-col {
        flex: 1;
        padding: 6px 8px;
        border-right: 1px solid #000;
      }
      .tax-grid-col:last-child {
        border-right: none;
      }
      .tax-grid-half {
        width: 50%;
      }
      .details-header {
        font-weight: 400;
        font-size: 9px;
        color: #555;
        margin-bottom: 4px;
      }
      .details-bold {
        font-weight: 700;
        font-size: 11px;
      }
      .split-col-row {
        display: flex;
        border-bottom: 1px solid #000;
        height: 36px;
      }
      .split-col-row:last-child {
        border-bottom: none;
      }
      .split-col-cell {
        flex: 1;
        padding: 4px 6px;
        border-right: 1px solid #000;
      }
      .split-col-cell:last-child {
        border-right: none;
      }
      .items-table-tax {
        width: 100%;
        border-collapse: collapse;
      }
      .items-table-tax th {
        border-bottom: 1px solid #000;
        border-right: 1px solid #000;
        padding: 4px 6px;
        font-size: 10px;
        font-weight: 800;
        text-align: center;
        height: 24px;
      }
      .items-table-tax th:last-child {
        border-right: none;
      }
      .items-table-tax td {
        border-right: 1px solid #000;
        padding: 4px 6px;
        vertical-align: top;
        height: 18px;
      }
      .items-table-tax td:last-child {
        border-right: none;
      }
      .items-table-tax .totals-row-tax td {
        border-top: 1px solid #000;
        border-bottom: 1px solid #000;
        font-weight: 800;
        height: 24px;
      }
      .hsn-summary-table {
        width: 100%;
        border-collapse: collapse;
        margin-top: -1px;
        font-size: 10px;
      }
      .hsn-summary-table th, .hsn-summary-table td {
        border: 1px solid #000;
        padding: 4px 6px;
        text-align: right;
      }
      .hsn-summary-table thead tr:first-child th:first-child, .hsn-summary-table tbody tr td:first-child {
        border-left: none;
      }
      .hsn-summary-table thead tr:first-child th:last-child, .hsn-summary-table tbody tr td:last-child {
        border-right: none;
      }
      .hsn-summary-table th {
        text-align: center;
        font-weight: 800;
      }
      .hsn-summary-table td.left-align {
        text-align: left;
      }
      .footer-signatures {
        display: flex;
        border-top: 1px solid #000;
        margin-top: auto;
        height: 130px;
      }
      .sig-box {
        flex: 1;
        padding: 6px 8px;
        border-right: 1px solid #000;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      .sig-box:last-child {
        border-right: none;
        text-align: center;
        align-items: center;
        justify-content: center;
      }
      .sig-title {
        font-size: 9px;
        color: #555;
      }
      .sig-space {
        font-weight: 800;
        font-size: 10px;
      }
    `;

    // Calculate Tax breakdown by HSN code
    const hsnSummaryMap = {};
    itemsWithCalculations.forEach(item => {
      const code = item.hsnSac || "997212";
      if (!hsnSummaryMap[code]) {
        hsnSummaryMap[code] = {
          taxableValue: 0,
          rate: item.gstRate || 18,
          taxAmount: 0,
        };
      }
      hsnSummaryMap[code].taxableValue += item.amountExclTax;
      hsnSummaryMap[code].taxAmount += (item.amountExclTax * (item.gstRate || 18) / 100);
    });

    const hsnRowsHtml = Object.keys(hsnSummaryMap).map(hsn => {
      const data = hsnSummaryMap[hsn];
      return `
        <tr>
          <td class="left-align">${hsn}</td>
          <td>${fmt(data.taxableValue)}</td>
          <td>${data.rate}%</td>
          <td>${fmt(data.taxAmount)}</td>
          <td>${data.rate}%</td>
          <td>${fmt(data.taxAmount)}</td>
          <td>${fmt(data.taxAmount)}</td>
        </tr>
      `;
    }).join("");

    const totalTaxableValueHSN = Object.values(hsnSummaryMap).reduce((sum, current) => sum + current.taxableValue, 0);
    const totalTaxHSN = Object.values(hsnSummaryMap).reduce((sum, current) => sum + current.taxAmount, 0);

    const itemsRowsHtml = itemsWithCalculations.map((item, index) => {
      return `
        <tr>
          <td style="text-align:center;">${index + 1}</td>
          <td style="font-weight:700;">${item.description || ""}</td>
          <td style="text-align:center;">${item.hsnSac || ""}</td>
          <td style="text-align:center;">${item.gstRate || 18}%</td>
          <td style="text-align:center;">${item.quantity || 1} ${item.unit || "nos"}</td>
          <td style="text-align:right;">${fmt(item.rateInclTax)}</td>
          <td style="text-align:right;">${fmt(item.rateExclTax)}</td>
          <td style="text-align:center;">${item.unit || "nos"}</td>
          <td style="text-align:center;">${item.discountPercentage ? item.discountPercentage + "%" : "-"}</td>
          <td style="text-align:right;font-weight:700;">${fmt(item.amountExclTax)}</td>
        </tr>
      `;
    }).join("");

    // Add extra padding rows to simulate standard invoice layout
    const extraRowsCount = Math.max(0, 8 - items.length);
    const paddingRowsHtml = Array.from({ length: extraRowsCount }).map(() => `
      <tr>
        <td>&nbsp;</td>
        <td>&nbsp;</td>
        <td>&nbsp;</td>
        <td>&nbsp;</td>
        <td>&nbsp;</td>
        <td>&nbsp;</td>
        <td>&nbsp;</td>
        <td>&nbsp;</td>
        <td>&nbsp;</td>
        <td>&nbsp;</td>
      </tr>
    `).join("");

    // GST lines
    let gstLinesHtml = "";
    if (details.gstType === "igst") {
      gstLinesHtml = `
        <tr>
          <td>&nbsp;</td>
          <td style="text-align:right;font-weight:700;font-style:italic;">IGST OUTPUT ${details.items[0]?.gstRate || 18}%</td>
          <td>&nbsp;</td>
          <td>&nbsp;</td>
          <td>&nbsp;</td>
          <td>&nbsp;</td>
          <td>&nbsp;</td>
          <td>&nbsp;</td>
          <td style="text-align:center;font-weight:700;">${details.items[0]?.gstRate || 18}%</td>
          <td style="text-align:right;font-weight:700;">${fmt(totalTax)}</td>
        </tr>
      `;
    } else {
      gstLinesHtml = `
        <tr>
          <td>&nbsp;</td>
          <td style="text-align:right;font-weight:700;font-style:italic;">CGST OUTPUT ${(details.items[0]?.gstRate || 18) / 2}%</td>
          <td>&nbsp;</td>
          <td>&nbsp;</td>
          <td>&nbsp;</td>
          <td>&nbsp;</td>
          <td>&nbsp;</td>
          <td>&nbsp;</td>
          <td style="text-align:center;font-weight:700;">${(details.items[0]?.gstRate || 18) / 2}%</td>
          <td style="text-align:right;font-weight:700;">${fmt(totalTax / 2)}</td>
        </tr>
        <tr>
          <td>&nbsp;</td>
          <td style="text-align:right;font-weight:700;font-style:italic;">SGST OUTPUT ${(details.items[0]?.gstRate || 18) / 2}%</td>
          <td>&nbsp;</td>
          <td>&nbsp;</td>
          <td>&nbsp;</td>
          <td>&nbsp;</td>
          <td>&nbsp;</td>
          <td>&nbsp;</td>
          <td style="text-align:center;font-weight:700;">${(details.items[0]?.gstRate || 18) / 2}%</td>
          <td style="text-align:right;font-weight:700;">${fmt(totalTax / 2)}</td>
        </tr>
      `;
    }

    return `<!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>Tax Invoice &mdash; ${invoice.invoiceNo}</title>
      <style>${sharedCSS}</style>
      <style>${taxCSS}</style>
    </head>
    <body>
      <div class="page">
        ${watermarkHtml}
        <div class="tax-container">
          
          <div class="tax-title">Tax Invoice</div>
          
          <!-- Top Section (Company & Invoice details) -->
          <div class="tax-grid-row">
            <div class="tax-grid-col tax-grid-half">
              <div class="details-bold">${company.companyName || "Robomiracle Technologies Private Ltd"}</div>
              <div style="margin-top:4px;line-height:1.4;">
                ${company.address || "196, Second floor, Robomiracle Technologies, Tulasi Chambers, Thiruvenkatasamy Rd W, R.S. Puram, Coimbatore, Tamil Nadu 641002"}<br>
                <strong>GSTIN/UIN:</strong> ${company.gstin || "33AALCR8923K1ZW"}<br>
                <strong>State Name:</strong> Tamil Nadu, <strong>Code:</strong> 33<br>
                <strong>Contact:</strong> ${company.phone ? (Array.isArray(company.phone) ? company.phone.join(", ") : company.phone) : "6379982673"}<br>
                <strong>E-Mail:</strong> ${company.email || "admin@robomiracle.com"}
              </div>
            </div>
            
            <div class="tax-grid-col tax-grid-half" style="padding:0;">
              <div class="split-col-row">
                <div class="split-col-cell">
                  <div class="details-header">Invoice No.</div>
                  <div class="details-bold">${invoice.invoiceNo}</div>
                </div>
                <div class="split-col-cell">
                  <div class="details-header">Dated</div>
                  <div class="details-bold">${formatShortDate(invoice.invoiceDate)}</div>
                </div>
              </div>
              <div class="split-col-row">
                <div class="split-col-cell">
                  <div class="details-header">Delivery Note</div>
                  <div style="font-weight:700;">${details.deliveryNote || ""}</div>
                </div>
                <div class="split-col-cell">
                  <div class="details-header">Mode/Terms of Payment</div>
                  <div style="font-weight:700;">${details.paymentMode || "NEFT"}</div>
                </div>
              </div>
              <div class="split-col-row">
                <div class="split-col-cell">
                  <div class="details-header">Reference No. &amp; Date</div>
                  <div style="font-weight:700;">${details.referenceNo || ""} ${formatShortDate(details.referenceDate)}</div>
                </div>
                <div class="split-col-cell">
                  <div class="details-header">Other References</div>
                  <div style="font-weight:700;">${details.otherReferences || ""}</div>
                </div>
              </div>
              <div class="split-col-row">
                <div class="split-col-cell">
                  <div class="details-header">Buyer's Order No.</div>
                  <div style="font-weight:700;">${details.buyerOrderNo || ""}</div>
                </div>
                <div class="split-col-cell">
                  <div class="details-header">Dated</div>
                  <div style="font-weight:700;">${formatShortDate(details.buyerOrderDate)}</div>
                </div>
              </div>
              <div class="split-col-row">
                <div class="split-col-cell">
                  <div class="details-header">Dispatch Doc No.</div>
                  <div style="font-weight:700;">${details.dispatchDocNo || ""}</div>
                </div>
                <div class="split-col-cell">
                  <div class="details-header">Delivery Note Date</div>
                  <div style="font-weight:700;">${formatShortDate(details.deliveryNoteDate)}</div>
                </div>
              </div>
              <div class="split-col-row">
                <div class="split-col-cell">
                  <div class="details-header">Dispatched through</div>
                  <div style="font-weight:700;">${details.dispatchedThrough || "Surface"}</div>
                </div>
                <div class="split-col-cell">
                  <div class="details-header">Destination</div>
                  <div style="font-weight:700;">${details.destination || ""}</div>
                </div>
              </div>
            </div>
          </div>
          
          <!-- Shipping / Consignee details -->
          <div class="tax-grid-row">
            <div class="tax-grid-col tax-grid-half">
              <div class="details-header">Consignee (Ship to)</div>
              <div class="details-bold">${consignee.name || ""}</div>
              <div style="margin-top:2px;line-height:1.4;">
                ${consignee.address || ""}<br>
                ${consignee.gstin ? `<strong>GSTIN:</strong> ${consignee.gstin}<br>` : ""}
                ${consignee.state ? `<strong>State:</strong> ${consignee.state} ${consignee.stateCode ? `, Code: ${consignee.stateCode}` : ""}` : ""}
              </div>
            </div>
            <div class="tax-grid-col tax-grid-half">
              <div class="details-header">Buyer (Bill to)</div>
              <div class="details-bold">${buyer.name || ""}</div>
              <div style="margin-top:2px;line-height:1.4;">
                ${buyer.address || ""}<br>
                ${buyer.gstin ? `<strong>GSTIN:</strong> ${buyer.gstin}<br>` : ""}
                ${buyer.state ? `<strong>State:</strong> ${buyer.state} ${buyer.stateCode ? `, Code: ${buyer.stateCode}` : ""}` : ""}
              </div>
            </div>
          </div>
          
          <!-- Items Table -->
          <table class="items-table-tax">
            <thead>
              <tr>
                <th style="width:5%;">Sl</th>
                <th style="width:40%;">Description of Goods</th>
                <th style="width:10%;">HSN/SAC</th>
                <th style="width:8%;">GST Rate</th>
                <th style="width:8%;">Quantity</th>
                <th style="width:12%;">Rate (Incl.)</th>
                <th style="width:12%;">Rate</th>
                <th style="width:5%;">per</th>
                <th style="width:5%;">Disc %</th>
                <th style="width:15%;border-right:none;">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${itemsRowsHtml}
              ${paddingRowsHtml}
              ${gstLinesHtml}
              ${roundOff !== 0 ? `
                <tr>
                  <td>&nbsp;</td>
                  <td style="text-align:right;font-weight:700;font-style:italic;">Round Off</td>
                  <td>&nbsp;</td>
                  <td>&nbsp;</td>
                  <td>&nbsp;</td>
                  <td>&nbsp;</td>
                  <td>&nbsp;</td>
                  <td>&nbsp;</td>
                  <td>&nbsp;</td>
                  <td style="text-align:right;font-weight:700;">${fmt(roundOff)}</td>
                </tr>
              ` : ""}
              <tr class="totals-row-tax">
                <td style="text-align:center;">&nbsp;</td>
                <td>Total</td>
                <td style="text-align:center;">&nbsp;</td>
                <td style="text-align:center;">&nbsp;</td>
                <td style="text-align:center;">${items.reduce((sum, i) => sum + (i.quantity || 1), 0)} Nos</td>
                <td style="text-align:right;">&nbsp;</td>
                <td style="text-align:right;">&nbsp;</td>
                <td style="text-align:center;">&nbsp;</td>
                <td style="text-align:center;">&nbsp;</td>
                <td style="text-align:right;border-right:none;font-size:12px;">₹ ${fmt(finalGrandTotal)}</td>
              </tr>
            </tbody>
          </table>
          
          <!-- Bottom breakdown and Bank info -->
          <div style="border-bottom:1px solid #000;padding:4px 8px;font-size:9px;">
            <strong>Amount Chargeable (in words):</strong> Indian Rupees ${invoice.totals.grandTotal ? getAmountInWords(invoice.totals.grandTotal) : ""} Only
          </div>
          
          <!-- HSN Summary Table -->
          <table class="hsn-summary-table">
            <thead>
              <tr>
                <th rowspan="2">HSN/SAC</th>
                <th rowspan="2">Taxable Value</th>
                <th colspan="2">Central Tax</th>
                <th colspan="2">State Tax</th>
                <th rowspan="2">Total Tax Amount</th>
              </tr>
              <tr>
                <th>Rate</th>
                <th>Amount</th>
                <th>Rate</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              ${hsnRowsHtml}
              <tr style="font-weight:800;">
                <td class="left-align">Total</td>
                <td>${fmt(totalTaxableValueHSN)}</td>
                <td>&nbsp;</td>
                <td>${fmt(totalTaxHSN / 2)}</td>
                <td>&nbsp;</td>
                <td>${fmt(totalTaxHSN / 2)}</td>
                <td>${fmt(totalTaxHSN)}</td>
              </tr>
            </tbody>
          </table>
          
          <div style="border-bottom:1px solid #000;padding:4px 8px;font-size:9px;">
            <strong>Tax Amount (in words):</strong> Indian Rupees ${totalTaxHSN ? getAmountInWords(totalTaxHSN) : ""} Only
          </div>
          
          <!-- Bank & Signatures -->
          <div class="footer-signatures">
            <div class="sig-box" style="flex:1.3;font-size:10px;">
              <div>
                <strong>Company's Bank Details</strong><br>
                A/c Holder's Name : <strong>${bankDetails.accountName || "Robomiracle Technologies Private Ltd"}</strong><br>
                Bank Name : <strong>${bankDetails.bankName || "Kotak Mahindra Bank"}</strong><br>
                A/c No. : <strong>${bankDetails.accountNo || "9009999909"}</strong><br>
                Branch &amp; IFS Code: <strong>${bankDetails.branch || "Coimbatore"}, ${bankDetails.ifscCode || "KKBK0008666"}</strong>
              </div>
            </div>
            
            <div class="sig-box" style="flex:0.7;border-right:none;">
              <div class="sig-title" style="text-align:center;width:100%;">for ROBOMIRACLE</div>
              <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;flex:1;">
                ${signatureBase64 ? `<img src="${signatureBase64}" style="height: 90px; width: auto; max-width: 160px; object-fit: contain; display:block;" alt="Seal & Signature" />` : ""}
                <div style="font-size:10px;font-weight:800;color:#000;margin-top:4px;text-align:center;">Authorised Signatory</div>
              </div>
            </div>
          </div>
          
        </div>
      </div>
    </body>
    </html>`;
  }
};

// Simple helper to convert number to words (Indian numbering system)
function getAmountInWords(num) {
  const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const numVal = Math.round(num);
  if (numVal === 0) return 'Zero';

  function convertToWords(n) {
    if (n < 20) return a[n];
    if (n < 100) return b[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + a[n % 10] : '');
    if (n < 1000) return a[Math.floor(n / 100)] + 'Hundred ' + (n % 100 !== 0 ? 'and ' + convertToWords(n % 100) : '');
    return '';
  }

  function convertGroup(n, divisor, label) {
    if (n >= divisor) {
      return convertToWords(Math.floor(n / divisor)) + label + ' ' + (n % divisor !== 0 ? ' ' : '');
    }
    return '';
  }

  let temp = numVal;
  let str = '';
  
  str += convertGroup(temp, 10000000, 'Crore');
  temp %= 10000000;
  
  str += convertGroup(temp, 100000, 'Lakh');
  temp %= 100000;
  
  str += convertGroup(temp, 1000, 'Thousand');
  temp %= 1000;
  
  if (temp > 0) {
    str += convertToWords(temp);
  }

  return str.trim();
}
