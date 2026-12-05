"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Calculator,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Package,
  Send,
  X,
} from "lucide-react";
import {
  DEFAULT_LULU_CONFIG,
  LULU_BINDINGS,
  LULU_FOIL_STAMPS,
  LULU_LINEN_COLORS,
  LULU_SHIPPING_LEVELS,
  LULU_TRIMS,
  LuluPrintConfig,
  LuluShippingLevel,
  computeLuluSpecs,
} from "@/lib/lulu";
import {
  generateLuluCoverPdf,
  generateLuluInteriorPdf,
} from "@/lib/luluPdfExport";
import { Storybook } from "@/lib/types";

interface LuluPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  book: Storybook;
}

type ModalTab = "specs" | "export" | "order";

interface QuoteResult {
  mode: "live" | "estimate";
  sandbox: boolean;
  quote: {
    currency: string;
    lineItemCost: string;
    shippingCost: string;
    taxCost: string;
    totalCost: string;
    note?: string;
  };
  coverDimensions: {
    widthIn: number;
    heightIn: number;
    source: string;
  };
}

function triggerBytesDownload(bytes: Uint8Array, filename: string) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export const LuluPrintModal: React.FC<LuluPrintModalProps> = ({
  isOpen,
  onClose,
  book,
}) => {
  const [tab, setTab] = useState<ModalTab>("order");
  const [purchasePlan, setPurchasePlan] = useState<"club" | "onetime">("club");
  const [config, setConfig] = useState<LuluPrintConfig>(DEFAULT_LULU_CONFIG);
  const [luluStatus, setLuluStatus] = useState<{
    configured: boolean;
    sandbox: boolean;
  }>({ configured: false, sandbox: true });

  const [isExportingInterior, setIsExportingInterior] = useState(false);
  const [isExportingCover, setIsExportingCover] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  // Cost quote & Lulu Print API order state
  const [shippingLevel, setShippingLevel] = useState<LuluShippingLevel>("MAIL");
  const [contactEmail, setContactEmail] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [street1, setStreet1] = useState("");
  const [city, setCity] = useState("");
  const [stateCode, setStateCode] = useState("");
  const [postcode, setPostcode] = useState("");
  const [countryCode, setCountryCode] = useState("US");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [interiorUrl, setInteriorUrl] = useState("");
  const [coverUrl, setCoverUrl] = useState("");

  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteResult, setQuoteResult] = useState<QuoteResult | null>(null);
  const [orderLoading, setOrderLoading] = useState(false);
  const [orderResult, setOrderResult] = useState<{
    printJobId: number;
    status: string;
    sandbox: boolean;
  } | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const specs = useMemo(
    () => computeLuluSpecs(config, book.pages.length),
    [config, book.pages.length]
  );

  useEffect(() => {
    if (!isOpen) return;
    fetch("/api/lulu/status")
      .then((res) => res.json())
      .then((info) => {
        if (typeof info?.configured === "boolean") {
          setLuluStatus({
            configured: info.configured,
            sandbox: Boolean(info.sandbox),
          });
        }
      })
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const handleDownloadInterior = async () => {
    setIsExportingInterior(true);
    setExportError(null);
    setExportMessage(null);
    try {
      const result = await generateLuluInteriorPdf(book, config);
      triggerBytesDownload(result.bytes, result.filename);
      setExportMessage(
        `Downloaded ${result.filename} (${result.pageCount} pages, ${specs.interiorWidthIn}" × ${specs.interiorHeightIn}" with 0.125" bleed).`
      );
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Could not export interior PDF."
      );
    } finally {
      setIsExportingInterior(false);
    }
  };

  const handleDownloadCover = async () => {
    setIsExportingCover(true);
    setExportError(null);
    setExportMessage(null);
    try {
      const overrideDims =
        quoteResult?.coverDimensions?.source === "lulu_api"
          ? {
              widthIn: quoteResult.coverDimensions.widthIn,
              heightIn: quoteResult.coverDimensions.heightIn,
            }
          : undefined;
      const result = await generateLuluCoverPdf(book, config, overrideDims);
      triggerBytesDownload(result.bytes, result.filename);
      setExportMessage(
        `Downloaded ${result.filename} (${overrideDims ? overrideDims.widthIn : specs.coverWidthIn}" × ${overrideDims ? overrideDims.heightIn : specs.coverHeightIn}" wraparound cover).`
      );
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Could not export cover PDF."
      );
    } finally {
      setIsExportingCover(false);
    }
  };

  const handleFetchQuote = async () => {
    setQuoteLoading(true);
    setApiError(null);
    try {
      const res = await fetch("/api/lulu/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config,
          storySceneCount: book.pages.length,
          shippingLevel,
          shippingAddress: {
            name: recipientName,
            street1,
            city,
            stateCode,
            postcode,
            countryCode,
            phoneNumber,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Quote calculation failed.");
      setQuoteResult(json as QuoteResult);
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : "Could not calculate Lulu quote."
      );
    } finally {
      setQuoteLoading(false);
    }
  };

  const handleSubmitPrintJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrderLoading(true);
    setApiError(null);
    setOrderResult(null);
    try {
      const res = await fetch("/api/lulu/print-job", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: book.title,
          contactEmail,
          config,
          storySceneCount: book.pages.length,
          shippingLevel,
          interiorUrl,
          coverUrl,
          shippingAddress: {
            name: recipientName,
            street1,
            city,
            stateCode,
            postcode,
            countryCode,
            phoneNumber,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Print job submission failed.");
      setOrderResult({
        printJobId: json.printJobId,
        status: json.status,
        sandbox: Boolean(json.sandbox),
      });
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : "Failed to submit Lulu Print-Job."
      );
    } finally {
      setOrderLoading(false);
    }
  };

  return (
    <div
      className="modal-backdrop no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lulu-modal-title"
      onClick={onClose}
    >
      <div
        className="modal-card lulu-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2 id="lulu-modal-title">Order Keepsake Hardcover</h2>
            <p
              style={{
                margin: "2px 0 0",
                fontSize: "0.85rem",
                color: "var(--ink-muted)",
              }}
            >
              {`Printed to order via Lulu Direct in 3–5 business days • "${book.title}"`}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close Hardcover Order Studio"
          >
            <X size={18} />
          </button>
        </div>

        <div className="lulu-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "order"}
            className={`lulu-tab ${tab === "order" ? "active" : ""}`}
            onClick={() => setTab("order")}
          >
            <Package size={15} /> 1. Order Hardcover
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "export"}
            className={`lulu-tab ${tab === "export" ? "active" : ""}`}
            onClick={() => setTab("export")}
          >
            <FileText size={15} /> 2. Print-Ready PDFs
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "specs"}
            className={`lulu-tab ${tab === "specs" ? "active" : ""}`}
            onClick={() => setTab("specs")}
          >
            <BookOpen size={15} /> 3. Format &amp; Lulu Specs
          </button>
        </div>

        {tab === "specs" && (
          <div className="lulu-tab-body">
            <div className="form-field" style={{ marginBottom: 18 }}>
              <span className="form-label">Children&apos;s Book Trim Size</span>
              <div className="option-grid-2">
                {LULU_TRIMS.map((trim) => (
                  <button
                    key={trim.id}
                    type="button"
                    className={`choice-card ${
                      config.trim === trim.id ? "selected" : ""
                    }`}
                    onClick={() =>
                      setConfig((prev) => ({ ...prev, trim: trim.id }))
                    }
                  >
                    <strong>{trim.label}</strong>
                    <span>{trim.dimensionsLabel}</span>
                    <span>{trim.recommendedFor}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="form-field" style={{ marginBottom: 18 }}>
              <span className="form-label">
                Lulu Binding &amp; Minimum Page Requirement
              </span>
              <div className="option-grid-2">
                {LULU_BINDINGS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className={`choice-card ${
                      config.binding === b.id ? "selected" : ""
                    }`}
                    onClick={() =>
                      setConfig((prev) => ({ ...prev, binding: b.id }))
                    }
                  >
                    <strong>{b.label}</strong>
                    <span>{b.description}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="form-grid" style={{ marginBottom: 18 }}>
              <div className="form-field">
                <span className="form-label">Interior Color &amp; Paper</span>
                <div className="chip-group">
                  <button
                    type="button"
                    className={`chip-btn ${
                      config.colorQuality === "PRE" ? "selected" : ""
                    }`}
                    onClick={() =>
                      setConfig((prev) => ({ ...prev, colorQuality: "PRE" }))
                    }
                  >
                    Premium Color (80# Coated)
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${
                      config.colorQuality === "STD" ? "selected" : ""
                    }`}
                    onClick={() =>
                      setConfig((prev) => ({ ...prev, colorQuality: "STD" }))
                    }
                  >
                    Standard Color (60# Uncoated)
                  </button>
                </div>
              </div>

              <div className="form-field">
                <span className="form-label">Cover Finish &amp; Quantity</span>
                <div className="chip-group">
                  <button
                    type="button"
                    className={`chip-btn ${
                      config.finish === "M" ? "selected" : ""
                    }`}
                    onClick={() =>
                      setConfig((prev) => ({ ...prev, finish: "M" }))
                    }
                  >
                    Matte Velvet
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${
                      config.finish === "G" ? "selected" : ""
                    }`}
                    onClick={() =>
                      setConfig((prev) => ({ ...prev, finish: "G" }))
                    }
                  >
                    Glossy
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={config.quantity}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        quantity: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                    className="input"
                    style={{ width: 84, padding: "7px 10px" }}
                    aria-label="Copy quantity"
                  />
                </div>
              </div>
            </div>

            {config.binding === "DJ" && (
              <div className="form-grid" style={{ marginBottom: 18 }}>
                <div className="form-field">
                  <span className="form-label">Linen Wrap Color</span>
                  <div className="chip-group">
                    {LULU_LINEN_COLORS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className={`chip-btn ${
                          config.linenColor === c.id ? "selected" : ""
                        }`}
                        onClick={() =>
                          setConfig((prev) => ({ ...prev, linenColor: c.id }))
                        }
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="form-field">
                  <span className="form-label">Spine Foil Stamp</span>
                  <div className="chip-group">
                    {LULU_FOIL_STAMPS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className={`chip-btn ${
                          config.foilStamp === f.id ? "selected" : ""
                        }`}
                        onClick={() =>
                          setConfig((prev) => ({ ...prev, foilStamp: f.id }))
                        }
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="lulu-spec-summary">
              <div className="lulu-spec-header">
                <CheckCircle2 size={18} />
                <strong>Lulu Print Compliance Verified</strong>
                <span className="lulu-sku-badge">{specs.podPackageId}</span>
              </div>
              <div className="lulu-spec-grid">
                <div>
                  <span className="spec-k">Interior Page Count</span>
                  <strong>
                    {`${specs.finalPageCount} pages (Min ${specs.binding.minPages} satisfied)`}
                  </strong>
                  {specs.addedKeepsakePages > 0 && (
                    <small>
                      {`Includes ${specs.addedKeepsakePages} bonus keepsake & drawing pages to meet ${specs.binding.label} minimum`}
                    </small>
                  )}
                </div>
                <div>
                  <span className="spec-k">Interior PDF (+0.125&quot; Bleed)</span>
                  <strong>
                    {`${specs.interiorWidthIn}" × ${specs.interiorHeightIn}" (No crop marks)`}
                  </strong>
                  <small>{specs.paperLabel}</small>
                </div>
                <div>
                  <span className="spec-k">Wraparound Cover PDF</span>
                  <strong>
                    {`${specs.coverWidthIn}" × ${specs.coverHeightIn}"`}
                  </strong>
                  <small>
                    {specs.spineWidthIn > 0
                      ? `Spine: ${specs.spineWidthIn}" • Wrap: ${specs.binding.coverWrapIn}"`
                      : `Saddle-stitch flat cover • Bleed: ${specs.binding.coverWrapIn}"`}
                  </small>
                </div>
                <div>
                  <span className="spec-k">Production &amp; ISBN</span>
                  <strong>{specs.binding.productionDays}</strong>
                  <small>No ISBN required for Lulu Direct / Print API</small>
                </div>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                marginTop: 18,
              }}
            >
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setTab("export")}
              >
                Next: Export Print-Ready PDFs
              </button>
            </div>
          </div>
        )}

        {tab === "export" && (
          <div className="lulu-tab-body">
            <p
              style={{
                marginTop: 0,
                color: "var(--ink-muted)",
                fontSize: "0.92rem",
              }}
            >
              Lulu Direct and Lulu.com require <strong>two separate PDFs</strong>
              : a single-page interior PDF with 0.125&quot; full bleed and a
              wraparound cover PDF (Back + Spine + Front) with no crop marks.
            </p>

            {exportError && (
              <div className="alert-error" role="alert">
                <AlertCircle size={16} />
                <span>{exportError}</span>
              </div>
            )}

            {exportMessage && (
              <div
                style={{
                  padding: "12px 14px",
                  borderRadius: 12,
                  background: "var(--sage-soft)",
                  color: "var(--sage)",
                  fontSize: "0.88rem",
                  fontWeight: 600,
                  marginBottom: 16,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <CheckCircle2 size={16} />
                <span>{exportMessage}</span>
              </div>
            )}

            <div className="option-grid-2" style={{ marginBottom: 20 }}>
              <div className="lulu-download-card">
                <span className="studio-tag">File 1 of 2 • Single Pages</span>
                <h3>Interior PDF</h3>
                <p>
                  {`${specs.finalPageCount} pages at ${specs.interiorWidthIn}" × ${specs.interiorHeightIn}" (Trim + 0.125" bleed). Includes Title, Dedication, Story Spreads, Tonight's Extraordinary Word & keepsake pages.`}
                </p>
                <button
                  id="lulu-download-interior"
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={isExportingInterior}
                  onClick={handleDownloadInterior}
                >
                  <Download size={15} />
                  {isExportingInterior
                    ? "Building Interior PDF..."
                    : "Download interior.pdf"}
                </button>
              </div>

              <div className="lulu-download-card">
                <span className="studio-tag">File 2 of 2 • Full Wrap</span>
                <h3>Wraparound Cover PDF</h3>
                <p>
                  {`1 wraparound spread at ${specs.coverWidthIn}" × ${specs.coverHeightIn}" sized for ${specs.binding.label} (${specs.finalPageCount}p). Barcode zone left clear on back cover.`}
                </p>
                <button
                  id="lulu-download-cover"
                  type="button"
                  className="btn btn-sage btn-sm"
                  disabled={isExportingCover}
                  onClick={handleDownloadCover}
                >
                  <Download size={15} />
                  {isExportingCover
                    ? "Building Cover PDF..."
                    : "Download cover.pdf"}
                </button>
              </div>
            </div>

            <div className="lulu-spec-summary">
              <strong style={{ display: "block", marginBottom: 8 }}>
                Upload Directly to Lulu Direct or Lulu.com
              </strong>
              <ol
                style={{
                  margin: 0,
                  paddingLeft: 18,
                  fontSize: "0.86rem",
                  color: "var(--ink-muted)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 5,
                }}
              >
                <li>
                  Open{" "}
                  <a
                    href="https://www.lulu.com/create/childrens-books"
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      color: "var(--accent)",
                      textDecoration: "underline",
                    }}
                  >
                    Lulu Create a Children&apos;s Book <ExternalLink size={11} style={{ display: "inline" }} />
                  </a>{" "}
                  or your Lulu Direct store (Shopify / Wix / WooCommerce).
                </li>
                <li>
                  Select <strong>{specs.trim.label}</strong> (
                  {specs.trim.dimensionsLabel}),{" "}
                  <strong>{specs.binding.label}</strong>, and{" "}
                  <strong>{specs.paperLabel}</strong>.
                </li>
                <li>
                  Upload both <code>interior.pdf</code> and{" "}
                  <code>cover.pdf</code> — no ISBN is needed for personal or
                  Lulu Direct orders!
                </li>
              </ol>
            </div>
          </div>
        )}

        {tab === "order" && (
          <div className="lulu-tab-body">
            <div className="plan-compare-grid" style={{ marginBottom: 16 }}>
              <button
                type="button"
                className={`plan-card ${purchasePlan === "club" ? "selected" : ""}`}
                onClick={() => setPurchasePlan("club")}
              >
                <span className="plan-save-badge">SAVE 44% &bull; MOST POPULAR</span>
                <div className="plan-price-line">
                  <strong>$24.99</strong>
                  <span>/book</span>
                  <span className="price-strike">$44.99</span>
                </div>
                <strong className="plan-title">BookMagic+ Monthly Club</strong>
                <p>
                  A new keepsake hardcover starring your child each month. Pick
                  your next story or pause/cancel anytime.
                </p>
              </button>

              <button
                type="button"
                className={`plan-card ${purchasePlan === "onetime" ? "selected" : ""}`}
                onClick={() => setPurchasePlan("onetime")}
              >
                <span className="plan-save-badge muted">GREAT FOR GIFTING</span>
                <div className="plan-price-line">
                  <strong>$44.99</strong>
                  <span>/book</span>
                </div>
                <strong className="plan-title">One-Time Hardcover</strong>
                <p>
                  Just this personalized hardcover edition — no subscription.
                  Printed in 3–5 business days via Lulu Direct.
                </p>
              </button>
            </div>

            <div className="edition-quick-bar" style={{ marginBottom: 14 }}>
              <div>
                <strong>{`${specs.trim.label} • ${specs.binding.label}`}</strong>
                <span>
                  {`${specs.finalPageCount} thick full-color pages • Ships in ${specs.binding.productionDays}`}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setTab("specs")}
              >
                Change Trim / Binding
              </button>
            </div>

            <div
              style={{
                padding: "10px 14px",
                borderRadius: 12,
                background: luluStatus.configured
                  ? "var(--sage-soft)"
                  : "var(--gold-soft)",
                color: luluStatus.configured ? "var(--sage)" : "#5e4418",
                fontSize: "0.84rem",
                marginBottom: 16,
              }}
            >
              {luluStatus.configured ? (
                <>
                  <strong>
                    Lulu Print API Connected (
                    {luluStatus.sandbox ? "Sandbox Test Mode" : "Production"}):
                  </strong>{" "}
                  Live cost calculations, cover dimensions, and print jobs are
                  enabled.
                </>
              ) : (
                <>
                  <strong>Lulu Print API Keys Not Set Yet:</strong> Cost quotes
                  below use Lulu&apos;s published estimates. Add{" "}
                  <code>LULU_CLIENT_KEY</code>, <code>LULU_CLIENT_SECRET</code>,
                  and <code>LULU_USE_SANDBOX=true</code> in Vercel Environment
                  Variables (from{" "}
                  <a
                    href="https://developers.sandbox.lulu.com/"
                    target="_blank"
                    rel="noreferrer"
                    style={{ textDecoration: "underline" }}
                  >
                    developers.sandbox.lulu.com
                  </a>
                  ) to enable automated API fulfillment.
                </>
              )}
            </div>

            {apiError && (
              <div className="alert-error" role="alert">
                <AlertCircle size={16} />
                <span>{apiError}</span>
              </div>
            )}

            {orderResult && (
              <div
                style={{
                  padding: "14px 16px",
                  borderRadius: 12,
                  background: "var(--sage-soft)",
                  color: "var(--sage)",
                  marginBottom: 16,
                  fontSize: "0.9rem",
                }}
              >
                <strong>
                  Print-Job #{orderResult.printJobId} Submitted!
                </strong>{" "}
                Status: <code>{orderResult.status}</code> (
                {orderResult.sandbox ? "Sandbox — test only" : "Production"}).
              </div>
            )}

            <form onSubmit={handleSubmitPrintJob}>
              <div className="form-grid" style={{ marginBottom: 14 }}>
                <div className="form-field">
                  <label className="form-label" htmlFor="lulu-recipient">
                    Recipient Name
                  </label>
                  <input
                    id="lulu-recipient"
                    className="input"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="Jane Doe"
                    required
                  />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="lulu-email">
                    Contact Email
                  </label>
                  <input
                    id="lulu-email"
                    type="email"
                    className="input"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                  />
                </div>
                <div className="form-field full">
                  <label className="form-label" htmlFor="lulu-street">
                    Street Address
                  </label>
                  <input
                    id="lulu-street"
                    className="input"
                    value={street1}
                    onChange={(e) => setStreet1(e.target.value)}
                    placeholder="123 Storybook Lane"
                    required
                  />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="lulu-city">
                    City
                  </label>
                  <input
                    id="lulu-city"
                    className="input"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Seattle"
                    required
                  />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="lulu-state">
                    State / Province &amp; ZIP
                  </label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input
                      id="lulu-state"
                      className="input"
                      style={{ width: 84 }}
                      value={stateCode}
                      onChange={(e) => setStateCode(e.target.value.toUpperCase())}
                      placeholder="WA"
                      maxLength={4}
                    />
                    <input
                      className="input"
                      value={postcode}
                      onChange={(e) => setPostcode(e.target.value)}
                      placeholder="98101"
                      required
                    />
                  </div>
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="lulu-country">
                    Country Code &amp; Phone
                  </label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input
                      id="lulu-country"
                      className="input"
                      style={{ width: 72 }}
                      value={countryCode}
                      onChange={(e) =>
                        setCountryCode(e.target.value.toUpperCase())
                      }
                      maxLength={2}
                      required
                    />
                    <input
                      className="input"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="+1 206 555 0100"
                      required
                    />
                  </div>
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="lulu-shipping">
                    Shipping Speed
                  </label>
                  <select
                    id="lulu-shipping"
                    className="select"
                    value={shippingLevel}
                    onChange={(e) =>
                      setShippingLevel(e.target.value as LuluShippingLevel)
                    }
                  >
                    {LULU_SHIPPING_LEVELS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {`${s.label} (${s.eta})`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  flexWrap: "wrap",
                  marginBottom: 16,
                }}
              >
                <button
                  id="lulu-calc-quote-btn"
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={quoteLoading}
                  onClick={handleFetchQuote}
                >
                  <Calculator size={15} />
                  {quoteLoading
                    ? "Calculating..."
                    : luluStatus.configured
                      ? "Get Live Lulu Quote"
                      : "Estimate Print + Shipping Cost"}
                </button>

                {quoteResult && (
                  <div className="lulu-quote-pill">
                    <span>
                      {`Print: $${quoteResult.quote.lineItemCost} • Ship: $${quoteResult.quote.shippingCost}`}
                    </span>
                    <strong>
                      {`Total: $${quoteResult.quote.totalCost} ${quoteResult.quote.currency}`}
                    </strong>
                  </div>
                )}
              </div>

              {quoteResult?.quote.note && (
                <p
                  style={{
                    fontSize: "0.8rem",
                    color: "var(--ink-subtle)",
                    marginTop: -8,
                    marginBottom: 14,
                  }}
                >
                  {quoteResult.quote.note}
                </p>
              )}

              {luluStatus.configured && (
                <div className="form-grid" style={{ marginBottom: 16 }}>
                  <div className="form-field">
                    <label className="form-label" htmlFor="lulu-interior-url">
                      Hosted interior.pdf URL
                    </label>
                    <input
                      id="lulu-interior-url"
                      type="url"
                      className="input"
                      value={interiorUrl}
                      onChange={(e) => setInteriorUrl(e.target.value)}
                      placeholder="https://.../interior.pdf"
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="lulu-cover-url">
                      Hosted cover.pdf URL
                    </label>
                    <input
                      id="lulu-cover-url"
                      type="url"
                      className="input"
                      value={coverUrl}
                      onChange={(e) => setCoverUrl(e.target.value)}
                      placeholder="https://.../cover.pdf"
                      required
                    />
                  </div>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={onClose}
                >
                  Close
                </button>
                <button
                  id="lulu-submit-job-btn"
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={!luluStatus.configured || orderLoading}
                  title={
                    !luluStatus.configured
                      ? "Add LULU_CLIENT_KEY and LULU_CLIENT_SECRET in Vercel to submit Print-Jobs via API"
                      : "Submit Print-Job to Lulu"
                  }
                >
                  <Send size={14} />
                  {orderLoading
                    ? "Submitting to Lulu..."
                    : luluStatus.sandbox
                      ? "Submit Sandbox Print-Job"
                      : "Submit Print-Job to Lulu"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
