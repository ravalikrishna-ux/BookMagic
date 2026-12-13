"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BookCheck,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  Package,
  ShieldCheck,
} from "lucide-react";
import { runPreflightChecks } from "@/lib/keepsakePaginator";
import {
  generateKeepsakeCoverPdf,
  generateKeepsakeInteriorPdf,
  triggerPdfDownload,
} from "@/lib/keepsakePdfExport";
import {
  KeepsakeProject,
  LocalMediaAsset,
  getIllustrationTheme,
} from "@/lib/keepsakeTypes";
import { computeLuluSpecs } from "@/lib/lulu";

interface ExportCheckoutStepProps {
  project: KeepsakeProject;
  mediaMeta: Record<string, LocalMediaAsset>;
  onBackToPreview: () => void;
  onJumpToAct: (actNum: 1 | 2 | 3 | 4 | 5) => void;
}

export const ExportCheckoutStep: React.FC<ExportCheckoutStepProps> = ({
  project,
  mediaMeta,
  onBackToPreview,
  onJumpToAct,
}) => {
  const artTheme = getIllustrationTheme(project.cast.illustrationThemeId);
  const preflight = useMemo(
    () => runPreflightChecks(project, mediaMeta),
    [project, mediaMeta]
  );

  const luluSpec = useMemo(
    () =>
      computeLuluSpecs(
        {
          trim: "square_85",
          binding: "CW",
          colorQuality: "PRE",
          finish: "M",
          linenColor: "N",
          foilStamp: "G",
          quantity: 1,
        },
        28
      ),
    []
  );

  const [exporting, setExporting] = useState<"interior" | "cover" | "both" | null>(
    null
  );
  const [progressPct, setProgressPct] = useState(0);
  const [exportNote, setExportNote] = useState<string | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteResult, setQuoteResult] = useState<{
    total?: string;
    shipping?: string;
    error?: string;
  } | null>(null);

  const safeSlug = (project.cast.bookTitle || "keepsake-book")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

  const handleDownloadInterior = async () => {
    setExporting("interior");
    setProgressPct(5);
    setExportNote(null);
    try {
      const bytes = await generateKeepsakeInteriorPdf(
        project,
        mediaMeta,
        setProgressPct
      );
      triggerPdfDownload(bytes, `${safeSlug}-interior-28p.pdf`);
      setExportNote("Downloaded 28-page interior.pdf (8.75\" × 8.75\" with 0.125\" bleed).");
    } catch (err) {
      setExportNote(
        err instanceof Error ? err.message : "Could not generate interior PDF."
      );
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadCover = async () => {
    setExporting("cover");
    setExportNote(null);
    try {
      const bytes = await generateKeepsakeCoverPdf(project, mediaMeta);
      triggerPdfDownload(bytes, `${safeSlug}-cover-casewrap.pdf`);
      setExportNote(
        `Downloaded wraparound cover.pdf (${luluSpec.coverWidthIn.toFixed(2)}" × ${luluSpec.coverHeightIn.toFixed(2)}").`
      );
    } catch (err) {
      setExportNote(
        err instanceof Error ? err.message : "Could not generate cover PDF."
      );
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadBoth = async () => {
    setExporting("both");
    setProgressPct(5);
    setExportNote(null);
    try {
      const interior = await generateKeepsakeInteriorPdf(
        project,
        mediaMeta,
        setProgressPct
      );
      triggerPdfDownload(interior, `${safeSlug}-interior-28p.pdf`);
      const cover = await generateKeepsakeCoverPdf(project, mediaMeta);
      triggerPdfDownload(cover, `${safeSlug}-cover-casewrap.pdf`);
      setExportNote(
        "Both print-ready PDFs downloaded locally! Ready to upload to Lulu Direct or your local printer."
      );
    } catch (err) {
      setExportNote(
        err instanceof Error ? err.message : "PDF export failed."
      );
    } finally {
      setExporting(null);
    }
  };

  const handleLiveLuluQuote = async () => {
    setQuoteLoading(true);
    setQuoteResult(null);
    try {
      const res = await fetch("/api/lulu/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          podPackageId: luluSpec.podPackageId,
          pageCount: 28,
          quantity: 1,
          shippingLevel: "MAIL",
          shippingAddress: {
            city: "San Francisco",
            country_code: "US",
            postcode: "94107",
            state_code: "CA",
            street1: "123 Keepsake Way",
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setQuoteResult({
          error:
            data.error ||
            "Estimated hardcover printing cost is ~$18–$24 + shipping on Lulu.com.",
        });
      } else {
        setQuoteResult({
          total: data.total_cost_incl_tax || data.total_cost_excl_tax || "N/A",
          shipping: data.shipping_cost?.total_cost_excl_tax || "Included",
        });
      }
    } catch {
      setQuoteResult({
        error:
          "Live quote unavailable right now. Estimated 28-page 8.5\"×8.5\" hardcover cost: ~$19.50 + shipping.",
      });
    } finally {
      setQuoteLoading(false);
    }
  };

  return (
    <div className="ks-step ks-export-step">
      <div className="ks-step-topbar">
        <button
          type="button"
          className="ks-btn ks-btn-ghost"
          onClick={onBackToPreview}
        >
          <ArrowLeft size={15} /> Back to Preview
        </button>
        <div className="ks-whisper-pill">
          <ShieldCheck size={14} /> Built privately in your browser
        </div>
      </div>

      <div className="ks-section-head">
        <span className="ks-kicker">Final Step &middot; Download &amp; Print</span>
        <h2>Your Book is Ready</h2>
        <p>
          8.5&quot; &times; 8.5&quot; Hardcover &middot; 28 Full-Color Pages
          &middot; Ready to print or order.
        </p>
      </div>

      <div className="ks-export-grid">
        {/* Left: Book Summary */}
        <div className="ks-card">
          <h3>
            <BookCheck size={17} /> Book Summary
          </h3>

          <div className="ks-preflight-summary">
            <div className="ks-pf-row">
              <span>Format</span>
              <strong>8.5&quot; &times; 8.5&quot; Hardcover</strong>
            </div>
            <div className="ks-pf-row">
              <span>Pages</span>
              <strong>28 full-color pages</strong>
            </div>
            <div className="ks-pf-row">
              <span>Cover Size</span>
              <strong>
                {luluSpec.coverWidthIn.toFixed(2)}&quot; &times;{" "}
                {luluSpec.coverHeightIn.toFixed(2)}&quot;
              </strong>
            </div>
            <div className="ks-pf-row">
              <span>Art Style</span>
              <strong>
                {artTheme.name} ({preflight.generatedIllustrationCount}/12
                {" "}illustrated)
              </strong>
            </div>
            <div className="ks-pf-row">
              <span>Chapters</span>
              <strong>{preflight.actsWithPhotos} of 5 with photos</strong>
            </div>
          </div>

          {preflight.issues.length === 0 ? (
            <div className="ks-pf-pass">
              <CheckCircle2 size={18} />
              <div>
                <strong>Everything looks great!</strong>
                <p>No text overflows, crisp artwork, and all chapters filled.</p>
              </div>
            </div>
          ) : (
            <div className="ks-pf-issues">
              {preflight.issues.map((issue) => (
                <div
                  key={issue.id}
                  className={`ks-pf-issue severity-${issue.severity}`}
                >
                  <AlertTriangle size={15} />
                  <div className="ks-pf-issue-body">
                    <strong>{issue.title}</strong>
                    <span>{issue.detail}</span>
                  </div>
                  {issue.actNumber && (
                    <button
                      type="button"
                      className="ks-btn ks-btn-ghost ks-btn-xs"
                      onClick={() => onJumpToAct(issue.actNumber!)}
                    >
                      Edit Chapter {issue.actNumber}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Download Print Files & Hardcover Fulfillment */}
        <div className="ks-card ks-export-actions-card">
          <h3>
            <Download size={17} /> Download Print Files
          </h3>
          <p className="ks-muted">
            Your <strong>{artTheme.name}</strong> hardcover interior and cover
            files are prepared privately right in your browser.
          </p>

          <button
            type="button"
            className="ks-btn ks-btn-primary ks-btn-lg ks-btn-block"
            disabled={exporting !== null || !preflight.ready}
            onClick={handleDownloadBoth}
          >
            {exporting ? (
              <>
                <Loader2 size={16} className="ks-spin" />
                Preparing PDF ({progressPct}%)...
              </>
            ) : (
              <>
                <Download size={16} /> Download Complete Print Files
              </>
            )}
          </button>

          <div className="ks-split-btns">
            <button
              type="button"
              className="ks-btn ks-btn-secondary"
              disabled={exporting !== null || !preflight.ready}
              onClick={handleDownloadInterior}
            >
              Interior Pages PDF
            </button>
            <button
              type="button"
              className="ks-btn ks-btn-secondary"
              disabled={exporting !== null}
              onClick={handleDownloadCover}
            >
              Hardcover Cover PDF
            </button>
          </div>

          {exportNote && <div className="ks-export-note">{exportNote}</div>}

          <hr className="ks-divider" />

          <h3>
            <Package size={17} /> Order Printed Hardcover (Lulu Direct)
          </h3>
          <p className="ks-muted">
            Check live hardcover printing cost or upload your print files
            directly to Lulu.
          </p>

          <div className="ks-split-btns">
            <button
              type="button"
              className="ks-btn ks-btn-secondary"
              disabled={quoteLoading}
              onClick={handleLiveLuluQuote}
            >
              {quoteLoading ? (
                <>
                  <Loader2 size={14} className="ks-spin" /> Checking...
                </>
              ) : (
                "Estimate Print Cost"
              )}
            </button>
            <a
              href="https://www.lulu.com/create/books"
              target="_blank"
              rel="noreferrer"
              className="ks-btn ks-btn-ghost"
            >
              Open Lulu.com <ExternalLink size={14} />
            </a>
          </div>

          {quoteResult && (
            <div className="ks-quote-box">
              {quoteResult.error ? (
                <span>{quoteResult.error}</span>
              ) : (
                <span>
                  Estimated Lulu Print Total: <strong>${quoteResult.total}</strong>{" "}
                  (Shipping: ${quoteResult.shipping})
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
