import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { DocumentSectionContent, WhyTestronItem } from "@testron/shared";
import {
  effectiveHeadingText,
  getHeadingOverride,
  indiaCgstSgstSplit,
  inferTaxPercent,
  isIndiaIssuingEntity,
} from "@testron/shared";
import type { QuotationPdfContext } from "./types.js";
import type { QuotationLineItem } from "@prisma/client";
import {
  contactLine,
  commercialOfferNoteHtml,
  commercialSummaryHtml,
  coreCompetenciesHtml,
  escapeHtml,
  formatAmount,
  formatCoverDate,
  formatHeaderDate,
  formatQty,
  formatTaxAmount,
  industriesServedHtml,
  isBankDetailsPlaceholderValue,
  multilineDetailValueHtml,
  offerIntroHtml,
  paragraphsHtml,
  parseBankDetailsForDetailTable,
  planStandardTermsFromText,
  preparerLine,
  validityDetailHtml,
  whyTestronBodyHtml,
  WHY_TESTRON_ICONS,
  whyTestronItems,
  type StandardTermsClause,
  type TermsLayoutMetrics,
} from "./format.js";

const moduleDir = dirname(fileURLToPath(import.meta.url));

function resolveAssetPath(...segments: string[]): string {
  const candidates = [
    join(process.cwd(), "assets", ...segments),
    join(process.cwd(), "apps/api/assets", ...segments),
    join(moduleDir, "../../assets", ...segments),
    join(moduleDir, "../../../assets", ...segments),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(`Quotation asset not found: ${segments.join("/")}`);
}

export function loadTemplateCss(): string {
  return readFileSync(resolveAssetPath("templates", "quotation.css"), "utf8");
}

function loadImageDataUri(...segments: string[]): string {
  const path = resolveAssetPath(...segments);
  const buffer = readFileSync(path);
  const ext = path.toLowerCase().endsWith(".svg") ? "svg+xml" : "png";
  if (ext === "svg+xml") {
    return `data:image/svg+xml;base64,${buffer.toString("base64")}`;
  }
  return `data:image/png;base64,${buffer.toString("base64")}`;
}

function quotationDocumentContent(ctx: QuotationPdfContext): DocumentSectionContent {
  return ctx.quotation.documentContent as DocumentSectionContent;
}

function headingDisplayText(
  ctx: QuotationPdfContext,
  headingId: string,
  defaultText: string,
): string {
  return effectiveHeadingText(quotationDocumentContent(ctx), headingId, defaultText);
}

function quotationSheetDate(ctx: QuotationPdfContext): string {
  return headingDisplayText(ctx, "quote.quotationDate", formatHeaderDate());
}

function coverPreparedByParts(ctx: QuotationPdfContext): { name: string; role: string } {
  const prep = preparerLine(ctx.preparer);
  const prepComma = prep.indexOf(", ");
  const defaultName = prepComma >= 0 ? prep.slice(0, prepComma) : prep;
  const defaultRole = prepComma >= 0 ? prep.slice(prepComma + 2) : "";
  const override = getHeadingOverride(quotationDocumentContent(ctx), "cover.preparedBy");
  if (!override) {
    return { name: defaultName, role: defaultRole };
  }
  const newline = override.indexOf("\n");
  if (newline >= 0) {
    return {
      name: override.slice(0, newline).trim(),
      role: override.slice(newline + 1).trim(),
    };
  }
  return { name: override, role: "" };
}

function sectionHead(number: number, title: string): string {
  return `
    <div class="section-block">
      <div class="section-title-band">
        <div class="section-head">
          <span class="section-index">${number}.</span>
          <h2>${escapeHtml(title)}</h2>
        </div>
      </div>
      <hr class="section-rule-cyan" />
    </div>`;
}

function sheetHeader(ctx: QuotationPdfContext, assets: QuotationAssets): string {
  const issuer = ctx.company;
  const qn = escapeHtml(ctx.quotation.quotationNumber);
  return `
    <header class="sheet-header">
      <img class="header-logo" src="${assets.headerLogo}" alt="" />
      <div class="header-issuer">${escapeHtml(issuer.issuerLegalName)}</div>
      <div class="header-meta">
        <div class="header-quote"><strong>Quotation No.:</strong> ${qn}</div>
        <div class="header-date"><strong>Date:</strong> ${escapeHtml(quotationSheetDate(ctx))}</div>
      </div>
    </header>`;
}

function sheetFooter(ctx: QuotationPdfContext, pageNumber: number): string {
  const issuer = ctx.company;
  return `
    <div class="sheet-footer-wrap">
      <footer class="sheet-footer">
        <div class="footer-line">
          ${escapeHtml(issuer.website)} &nbsp;|&nbsp; ${escapeHtml(issuer.billingEmail)} &nbsp;|&nbsp; ${escapeHtml(issuer.phone)}
        </div>
        <div class="footer-line">
          Manufacturing Facility: ${escapeHtml(issuer.manufacturingFacilityLabel)} &nbsp;|&nbsp; Page ${pageNumber}
        </div>
      </footer>
      <div class="sheet-footer-note">
        Prepared by ${escapeHtml(issuer.issuerLegalName)} – Confidential Commercial Proposal
      </div>
    </div>`;
}

function sheetPage(
  ctx: QuotationPdfContext,
  assets: QuotationAssets,
  pageNumber: number,
  body: string,
  flow = false,
  sheetClass = "",
): string {
  const flowClass = flow ? "page-flow" : "";
  const extraClass = sheetClass.trim();
  return `
    <div class="page sheet ${flowClass}${extraClass ? ` ${extraClass}` : ""}">
      ${sheetHeader(ctx, assets)}
      <div class="sheet-body">
        <div class="sheet-body-inner">${body}</div>
      </div>
      ${sheetFooter(ctx, pageNumber)}
    </div>`;
}

function emailPhoneHtml(email: string, phone: string): string {
  const emailText = email.trim();
  const phoneText = phone.trim();
  const emailPart = emailText
    ? `<a class="detail-link" href="mailto:${escapeHtml(emailText)}">${escapeHtml(emailText)}</a>`
    : "";
  const phonePart = escapeHtml(phoneText);
  if (emailPart && phonePart) {
    return `${emailPart} / ${phonePart}`;
  }
  return emailPart || phonePart;
}

function detailTableHtml(
  fields: Array<{
    label: string;
    value: string;
    valueHtml?: string;
    placeholder?: boolean;
  }>,
): string {
  const rows = fields
    .filter((field) => field.value.trim() || field.valueHtml)
    .map((field) => {
      let valueHtml = field.valueHtml;
      if (!valueHtml) {
        const escaped = escapeHtml(field.value);
        valueHtml = field.placeholder
          ? `<span class="detail-placeholder">${escaped}</span>`
          : escaped.split(/\n/).join("<br>");
      }
      return `<tr>
        <th class="detail-label">${escapeHtml(field.label)}</th>
        <td class="detail-value">${valueHtml}</td>
      </tr>`;
    })
    .join("");
  return `<table class="detail-table"><tbody>${rows}</tbody></table>`;
}

function detailSection(title: string, fields: Array<{ label: string; value: string; valueHtml?: string }>): string {
  return `
    <div class="detail-section">
      <div class="subsection-head">${escapeHtml(title)}</div>
      ${detailTableHtml(fields)}
    </div>`;
}

function coverPreparedFor(companyName: string, country: string): string {
  const company = companyName.trim();
  const region = country.trim();
  if (!region || company.toLowerCase().includes(region.toLowerCase())) {
    return company;
  }
  return `${company} ${region}`;
}

function coverPage(ctx: QuotationPdfContext, assets: QuotationAssets): string {
  const issuer = ctx.company;
  const lead = ctx.lead;
  const { name: prepName, role: prepRole } = coverPreparedByParts(ctx);
  const licenseLine = [
    issuer.tradeLicense ? `Trade License: ${issuer.tradeLicense}` : "",
    issuer.trn ? `${issuer.trnLabel || "TRN"}: ${issuer.trn}` : "",
  ]
    .filter(Boolean)
    .join("  |  ");

  const metaRows: [string, string][] = [
    [
      "Prepared For",
      headingDisplayText(ctx, "cover.preparedFor", coverPreparedFor(lead.companyName, lead.country)),
    ],
    ["Quotation Number", ctx.quotation.quotationNumber],
    ["Date", headingDisplayText(ctx, "cover.date", formatCoverDate(ctx.quotation.createdAt))],
    ["Prepared By", prepName],
    ["Reference", headingDisplayText(ctx, "cover.reference", lead.reference)],
  ];

  const metaHtml = metaRows
    .filter(([, value]) => value.trim())
    .map(([label, value]) => {
      const valueHtml =
        label === "Prepared By" && prepRole
          ? `${escapeHtml(value)}<br>${escapeHtml(prepRole)}`
          : escapeHtml(value);
      return `<div class="cover-meta-row"><div class="label">${escapeHtml(label)}</div><div class="value">${valueHtml}</div></div>`;
    })
    .join("");

  const contactParts = [issuer.website, issuer.billingEmail, issuer.phone]
    .map((part) => part.trim())
    .filter(Boolean);
  const contactsHtml =
    contactParts.length > 0
      ? contactParts
          .map((part) => `<span class="cover-link">${escapeHtml(part)}</span>`)
          .join("&nbsp;|&nbsp;")
      : "";

  const addressHtml = escapeHtml(issuer.issuerAddress).replace(/\n/g, "<br>");

  return `
    <div class="page cover-page">
      <img class="cover-logo" src="${assets.coverBanner}" alt="" />
      <div class="cover-content-box">
        <div class="cover-rules-top">
          <hr class="cover-rule-cyan" />
        </div>
        <div class="cover-title-band">
          <h1 class="cover-title">${escapeHtml(headingDisplayText(ctx, "cover.title", "QUOTATION"))}</h1>
          <p class="cover-tagline">${escapeHtml(issuer.tagline)}</p>
        </div>
        <hr class="cover-rule-gray" />
        <div class="cover-meta">${metaHtml}</div>
      </div>
      <div class="cover-issuer">
        <div class="name">${escapeHtml(issuer.issuerLegalName)}</div>
        <div class="address">${addressHtml}</div>
        ${licenseLine ? `<div class="license">${escapeHtml(licenseLine)}</div>` : ""}
        ${contactsHtml ? `<div class="contacts">${contactsHtml}</div>` : ""}
      </div>
      <div class="cover-confidential">${escapeHtml(
        headingDisplayText(
          ctx,
          "cover.confidential",
          quotationDocumentContent(ctx).confidentialNotice?.trim() || "CONFIDENTIAL",
        ),
      )}</div>
    </div>`;
}

function companyProfilePage(
  ctx: QuotationPdfContext,
  assets: QuotationAssets,
  content: DocumentSectionContent,
): string {
  const body = `
    ${sectionHead(1, "Company Profile")}
    <div class="body-text">
      <div class="subsection-head">About Testron Engineering</div>
      ${paragraphsHtml(content.companyProfileAbout)}
      <div class="subsection-head">Mission</div>
      ${paragraphsHtml(content.companyProfileMission)}
      <div class="subsection-head">Vision</div>
      ${paragraphsHtml(content.companyProfileVision)}
      <div class="subsection-head">Core Competencies</div>
      ${coreCompetenciesHtml(content.coreCompetencies)}
      <div class="subsection-head">Manufacturing Facility &amp; Global Support</div>
      ${paragraphsHtml(content.manufacturingFacility)}
      <div class="subsection-head">Industries Served</div>
      ${industriesServedHtml(content.industriesServed)}
    </div>`;
  return sheetPage(ctx, assets, 2, body, false, "sheet-p1");
}

function customerPage(ctx: QuotationPdfContext, assets: QuotationAssets): string {
  const lead = ctx.lead;
  const q = ctx.quotation;
  const prep = preparerLine(ctx.preparer);
  const contact = contactLine(lead.contactPerson, lead.contactPersonDesignation);
  const defaultEmailPhone = `${lead.email} / ${lead.phone}`;
  const emailPhoneOverride = getHeadingOverride(quotationDocumentContent(ctx), "customer.emailPhone");

  const customerFields = [
    {
      label: "Customer Name",
      value: headingDisplayText(ctx, "customer.companyName", lead.companyName),
    },
    { label: "Address", value: headingDisplayText(ctx, "customer.address", lead.companyAddress) },
    {
      label: "Contact Person",
      value: headingDisplayText(ctx, "customer.contactPerson", contact),
    },
    {
      label: "Email / Phone",
      value: headingDisplayText(ctx, "customer.emailPhone", defaultEmailPhone),
      valueHtml: emailPhoneOverride ? undefined : emailPhoneHtml(lead.email, lead.phone),
    },
    { label: "Reference", value: headingDisplayText(ctx, "customer.reference", lead.reference) },
  ];

  const quoteFields = [
    { label: "Quotation Number", value: q.quotationNumber },
    { label: "Quotation Date", value: quotationSheetDate(ctx) },
    {
      label: "Validity",
      value: `${q.validityDays} days from the date of this quotation, unless extended in writing`,
    },
    { label: "Currency", value: q.currency },
    { label: "Incoterms", value: q.incoterms },
    { label: "Country of Origin", value: q.originCountry },
    {
      label: "Prepared By",
      value: headingDisplayText(ctx, "quote.preparedBy", prep),
    },
  ];

  const body = `
    ${sectionHead(2, "Customer Details & Quotation Information")}
    ${detailSection("Customer Details", customerFields)}
    ${detailSection("Quotation Information", quoteFields)}
    <div class="subsection-head">Commercial Summary</div>
    <div class="body-text commercial-summary">${commercialSummaryHtml(ctx.company.commercialSummaryText)}</div>`;

  return sheetPage(ctx, assets, 3, body, false, "sheet-p2");
}

function offerDescriptionCell(description: string): string {
  return escapeHtml(description).replace(/\n/g, "<br>");
}

function offerUnitCell(row: QuotationLineItem): string {
  const unit = row.unit.trim();
  if (row.lineTotal === 0 && row.unitPrice === 0 && row.qty === 0 && /refer/i.test(unit)) {
    return "";
  }
  return escapeHtml(unit);
}

function offerPriceCell(row: QuotationLineItem, currency: string): string {
  if (row.unitPrice > 0) {
    return escapeHtml(formatAmount(row.unitPrice, currency));
  }
  return "";
}

function offerAmountCell(row: QuotationLineItem, currency: string): string {
  const unit = row.unit.trim();
  if (
    row.lineTotal === 0 &&
    row.unitPrice === 0 &&
    row.qty === 0 &&
    unit &&
    /refer/i.test(unit)
  ) {
    return `<span class="offer-amount-note">${escapeHtml(unit).replace(/\n/g, "<br>")}</span>`;
  }
  if (row.lineTotal > 0) {
    return escapeHtml(formatAmount(row.lineTotal, currency));
  }
  return "";
}

function offerTableBodyRows(lineItems: QuotationLineItem[], currency: string): string {
  return lineItems
    .map(
      (row, index) =>
        `<tr>
          <td class="col-no">${index + 1}</td>
          <td class="col-desc">${offerDescriptionCell(row.description)}</td>
          <td class="col-material">${escapeHtml(row.material)}</td>
          <td class="col-hsn">${escapeHtml(row.hsnCode)}</td>
          <td class="col-qty">${row.qty > 0 ? escapeHtml(formatQty(row.qty)) : ""}</td>
          <td class="col-unit">${offerUnitCell(row)}</td>
          <td class="col-price">${offerPriceCell(row, currency)}</td>
          <td class="col-amount">${offerAmountCell(row, currency)}</td>
        </tr>`,
    )
    .join("");
}

function offerTaxRows(
  entityCode: string,
  subtotal: number,
  taxAmount: number,
  taxPercent: number | null,
): string {
  const percent = taxPercent ?? inferTaxPercent(subtotal, taxAmount > 0 ? taxAmount : null) ?? 0;
  if (isIndiaIssuingEntity(entityCode) && taxAmount > 0 && percent > 0) {
    const split = indiaCgstSgstSplit(subtotal, percent, taxAmount);
    return `
        <tr class="offer-total-row offer-tax-row">
          <td class="offer-total-empty" colspan="6"></td>
          <td class="col-price offer-total-label">CGST ( ${split.cgstPercent} % )</td>
          <td class="col-amount">${escapeHtml(formatTaxAmount(split.cgstAmount))}</td>
        </tr>
        <tr class="offer-total-row offer-tax-row">
          <td class="offer-total-empty" colspan="6"></td>
          <td class="col-price offer-total-label">SGST ( ${split.sgstPercent} % )</td>
          <td class="col-amount">${escapeHtml(formatTaxAmount(split.sgstAmount))}</td>
        </tr>`;
  }
  const label = isIndiaIssuingEntity(entityCode) ? `GST ( ${percent} % )` : `VAT ( ${percent} % )`;
  return `
        <tr class="offer-total-row offer-tax-row">
          <td class="offer-total-empty" colspan="6"></td>
          <td class="col-price offer-total-label">${escapeHtml(label)}</td>
          <td class="col-amount">${escapeHtml(formatTaxAmount(taxAmount))}</td>
        </tr>`;
}

function offerTableTotalsFoot(
  entityCode: string,
  subtotal: number,
  taxAmount: number,
  taxPercent: number | null,
  grandTotal: number,
  currency: string,
): string {
  return `
      <tfoot>
        <tr class="offer-total-row">
          <td class="offer-total-empty" colspan="6"></td>
          <td class="col-price offer-total-label">Subtotal</td>
          <td class="col-amount">${escapeHtml(formatAmount(subtotal, currency))}</td>
        </tr>
        ${offerTaxRows(entityCode, subtotal, taxAmount, taxPercent)}
        <tr class="offer-table-rule-row" aria-hidden="true">
          <td colspan="8"></td>
        </tr>
        <tr class="offer-grand-total-row">
          <td class="offer-total-empty" colspan="5"></td>
          <td class="offer-grand-label" colspan="2">GRAND TOTAL (${escapeHtml(currency)})</td>
          <td class="col-amount offer-grand-value">${escapeHtml(formatAmount(grandTotal, currency))}</td>
        </tr>
      </tfoot>`;
}

function commercialOfferPage(ctx: QuotationPdfContext, assets: QuotationAssets): string {
  const q = ctx.quotation;
  const currency = q.currency;
  const taxAmount = q.taxAmount ?? 0;
  const noteHtml = commercialOfferNoteHtml(ctx.company.commercialOfferNote);
  const introHtml = ctx.company.offerIntroHtml
    ? ctx.company.offerIntroHtml
    : offerIntroHtml(currency);

  const body = `
    ${sectionHead(3, "Commercial Offer")}
    ${introHtml}
    <table class="offer-table">
      <thead>
        <tr>
          <th class="col-no">No.</th>
          <th class="col-desc">Description</th>
          <th class="col-material">Material</th>
          <th class="col-hsn">HSN Code</th>
          <th class="col-qty">Qty</th>
          <th class="col-unit">Unit</th>
          <th class="col-price">Unit Price</th>
          <th class="col-amount">Amount</th>
        </tr>
      </thead>
      <tbody>${offerTableBodyRows(q.lineItems, currency)}</tbody>
      ${offerTableTotalsFoot(q.issuingEntityCode, q.subtotal, taxAmount, q.taxPercent, q.grandTotal, currency)}
    </table>
    ${noteHtml}`;

  return sheetPage(ctx, assets, 4, body, false, "sheet-p3");
}

function commercialTermsPage(ctx: QuotationPdfContext, assets: QuotationAssets): string {
  const q = ctx.quotation;
  const commercialFields = [
    { label: "Delivery", value: q.deliveryTerms },
    { label: "Payment Terms", value: q.paymentTerms },
    { label: "Warranty", value: q.warrantyTerms },
    { label: "Packing", value: q.packingTerms },
    { label: "Inspection", value: q.inspectionTerms },
    {
      label: "Incoterms",
      value: "",
      valueHtml: multilineDetailValueHtml(q.incoterms),
    },
    { label: "Country of Origin", value: q.originCountry },
    {
      label: "Validity",
      value: "",
      valueHtml: validityDetailHtml(q.validityDays),
    },
  ];

  const { fields: bankFields, footerNote } = parseBankDetailsForDetailTable(
    ctx.company.bankDetailsText,
  );
  const bankTableFields = bankFields.map((field) => ({
    ...field,
    placeholder: isBankDetailsPlaceholderValue(field.value),
  }));

  const bankNoteHtml = footerNote.trim()
    ? `<p class="bank-details-note">${escapeHtml(footerNote)}</p>`
    : "";

  const body = `
    ${sectionHead(4, "Commercial Terms")}
    <div class="detail-section detail-section-terms">
      ${detailTableHtml(commercialFields)}
    </div>
    <div class="detail-section detail-section-bank">
      <div class="subsection-head">Bank Details</div>
      ${detailTableHtml(bankTableFields)}
      ${bankNoteHtml}
    </div>`;

  return sheetPage(ctx, assets, 5, body, false, "sheet-p4");
}

function whyCardHtml(item: WhyTestronItem, icon: string): string {
  return `<div class="why-card">
      <div class="why-icon" aria-hidden="true">${icon}</div>
      <div class="why-title">${escapeHtml(item.title)}</div>
      ${item.body.trim() ? `<div class="why-body">${whyTestronBodyHtml(item.body)}</div>` : ""}
    </div>`;
}

/** Section head above the clauses on the first standard-terms page. */
export function termsSectionHeadHtml(): string {
  return sectionHead(6, "Standard Terms & Conditions");
}

export function standardTermsClauseHtml(clause: { title: string; body: string }): string {
  const bodyHtml = escapeHtml(clause.body).replace(/\n/g, "<br>");
  return `<div class="terms-clause">
      <div class="terms-clause-title">${escapeHtml(clause.title)}</div>
      <div class="terms-clause-body">${bodyHtml}</div>
    </div>`;
}

function standardTermsTwoColumnHtml(clauses: Array<{ title: string; body: string }>): string {
  if (clauses.length === 0) {
    return "";
  }
  const clausesHtml = clauses.map(standardTermsClauseHtml).join("");
  return `<div class="terms-columns">${clausesHtml}</div>`;
}

function whyTestronPage(
  ctx: QuotationPdfContext,
  assets: QuotationAssets,
  content: DocumentSectionContent,
): string {
  const items = whyTestronItems(content);
  const cards = items
    .map((item, index) => whyCardHtml(item, WHY_TESTRON_ICONS[index] ?? "•"))
    .join("");

  const body = `
    ${sectionHead(5, "Why Testron Engineering")}
    <div class="why-grid">${cards}</div>`;

  return sheetPage(ctx, assets, 6, body, false, "sheet-p5");
}

/**
 * Standard terms page. The first one carries the section head; later ones continue
 * the clause flow so every terms page gets the full body height.
 */
function termsPage(
  ctx: QuotationPdfContext,
  assets: QuotationAssets,
  pageNumber: number,
  clauses: StandardTermsClause[],
  withSectionHead: boolean,
): string {
  const head = withSectionHead ? termsSectionHeadHtml() : "";
  const body = `${head}${standardTermsTwoColumnHtml(clauses)}`;
  return sheetPage(ctx, assets, pageNumber, body, false, "sheet-p6");
}

export function acceptanceBlockHtml(ctx: QuotationPdfContext): string {
  const lead = ctx.lead;
  const contact = contactLine(lead.contactPerson, lead.contactPersonDesignation, " / ");
  const prep = ctx.preparer.jobTitle.trim()
    ? `${ctx.preparer.name} / ${ctx.preparer.jobTitle}`
    : ctx.preparer.name;
  const preparedByDisplay = headingDisplayText(ctx, "quote.preparedBy", prep);
  const acceptedByDisplay = headingDisplayText(
    ctx,
    "acceptance.acceptedBy",
    lead.companyName,
  );
  const contactDisplay = headingDisplayText(ctx, "customer.contactPerson", contact);
  const issuerForDisplay = headingDisplayText(ctx, "acceptance.forIssuer", ctx.company.issuerLegalName);
  const signatureDate = quotationSheetDate(ctx);

  const acceptanceText = ctx.company.acceptanceBoilerplate.trim();

  return `
    <div class="acceptance-block">
      <h3>Acceptance</h3>
      <p>${escapeHtml(acceptanceText)}</p>
      <div class="sig-grid">
        <div class="sig-block">
          <div class="party">For ${escapeHtml(issuerForDisplay)}</div>
          <div>${escapeHtml(preparedByDisplay)}</div>
          <div>${escapeHtml(signatureDate)}</div>
        </div>
        <div class="sig-block">
          <div class="party">Accepted by ${escapeHtml(acceptedByDisplay)}</div>
          <div>${escapeHtml(contactDisplay)}</div>
          <div>${escapeHtml(signatureDate)}</div>
        </div>
      </div>
    </div>`;
}

function acceptancePage(
  ctx: QuotationPdfContext,
  assets: QuotationAssets,
  pageNumber: number,
  trailingTerms: StandardTermsClause[] = [],
): string {
  const finalTermsHtml = trailingTerms.length > 0 ? standardTermsTwoColumnHtml(trailingTerms) : "";
  const body = `${finalTermsHtml}${acceptanceBlockHtml(ctx)}`;
  return sheetPage(ctx, assets, pageNumber, body, false, "sheet-p7");
}

/**
 * Why Testron gets its own page; the standard terms then start on a fresh page so
 * their pagination never depends on the editable Why Testron content above them.
 */
function buildStandardTermsFlowPages(
  ctx: QuotationPdfContext,
  assets: QuotationAssets,
  content: DocumentSectionContent,
  startPageNumber: number,
  metrics: TermsLayoutMetrics | null,
): { html: string; nextPageNumber: number } {
  const plan = planStandardTermsFromText(ctx.company.standardTermsText, metrics);

  if (plan.oversizedClauseTitles.length > 0) {
    console.warn(
      `Quotation ${ctx.quotation.quotationNumber}: standard terms clause(s) taller than one page column and may clip — ${plan.oversizedClauseTitles.join("; ")}`,
    );
  }

  let pageNumber = startPageNumber;
  const parts: string[] = [whyTestronPage(ctx, assets, content)];
  pageNumber += 1;

  plan.termPages.forEach((clauses, index) => {
    parts.push(termsPage(ctx, assets, pageNumber, clauses, index === 0));
    pageNumber += 1;
  });

  parts.push(acceptancePage(ctx, assets, pageNumber, plan.acceptanceClauses));
  pageNumber += 1;

  return { html: parts.join(""), nextPageNumber: pageNumber };
}

type QuotationAssets = {
  coverBanner: string;
  headerLogo: string;
};

/**
 * Builds the full quotation document. Pass `metrics` from `measureTermsLayout` so
 * terms pagination uses real rendered clause heights; without it the character
 * estimator is used, which is accurate enough for previews and tests but should
 * not be relied on for the stored PDF.
 */
export function buildQuotationHtml(
  ctx: QuotationPdfContext,
  metrics: TermsLayoutMetrics | null = null,
): string {
  const css = loadTemplateCss();
  const assets: QuotationAssets = {
    coverBanner: loadImageDataUri("images", "reference", "cover-banner.png"),
    headerLogo: loadImageDataUri("images", "reference", "section-badge.png"),
  };
  const content = ctx.quotation.documentContent as DocumentSectionContent;

  const termsFlow = buildStandardTermsFlowPages(ctx, assets, content, 6, metrics);

  const pages = [
    coverPage(ctx, assets),
    companyProfilePage(ctx, assets, content),
    customerPage(ctx, assets),
    commercialOfferPage(ctx, assets),
    commercialTermsPage(ctx, assets),
    termsFlow.html,
  ].join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Quotation ${escapeHtml(ctx.quotation.quotationNumber)}</title>
  <style>${css}</style>
</head>
<body>${pages}</body>
</html>`;
}
