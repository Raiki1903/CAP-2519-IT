/**
 * Staff QR Tags: pick assets, preview their tags, and print a tag sheet.
 * Layer: page. Called by app/routes.tsx at /staff/qrtags.
 * Calls: features/assets/useStaffAssets.ts. No API: the sheet is built in the browser.
 * Used by: Staff asset labelling.
 */
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { useStaffAssets } from "@web/features/assets/useStaffAssets";
import { AssetTagBadge } from "@web/features/assets/assetBadges";
import { Button } from "@web/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@web/components/ui/card";
import { cn } from "@web/components/ui/utils";
import { Check, QrCode, Printer } from "lucide-react";

/** Lists the non-disposed assets for selection and prints the selected tags in a new window. Takes no props. */
export function QrTagsPage() {
  const { displayedAssets } = useStaffAssets();
  const [selectedQR, setSelectedQR] = useState<string[]>([]);

  const qrAssets = displayedAssets.filter(a => a.status !== "RETIRED");

  const toggleQR = (id: string) => setSelectedQR(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

  const handlePrintTags = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    // The print window copies each QR code from the preview's rendered SVG (id qr-svg-<tag>), so the preview must stay mounted.
    // TODO(H-20): asset names and labs are pasted into this HTML unescaped. Step 13 (shared html escaping).
    const tagsHtml = selectedQR.map(id => {
      const a = qrAssets.find(x => x.id === id);
      if (!a) return "";

      const svgElement = document.getElementById(`qr-svg-${id}`);
      const svgMarkup = svgElement ? svgElement.outerHTML : "";

      return `
        <div class="tag-card">
          <div class="tag-body">
            <div class="qr-container">
              ${svgMarkup}
            </div>
            <div class="text-container">
              <div class="tag-title">${a.name}</div>
              <div class="tag-meta">ID: ${a.id}</div>
              <div class="tag-meta">Lab: ${a.lab} &middot; ${a.location}</div>
              <div class="tag-link">adric.dlsu.edu.ph/assets/${a.id}</div>
            </div>
          </div>
          <div class="tag-footer">DLSU CCS AdRIC BEGA</div>
        </div>
      `;
    }).join("");

    printWindow.document.write(`
      <html>
        <head>
          <title>Print Assets QR Codes</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&family=Montserrat:wght@700;800&display=swap');
            body {
              font-family: 'Inter', sans-serif;
              margin: 0;
              padding: 20px;
              background: #ffffff;
            }
            .tags-grid {
              display: grid;
              grid-template-columns: repeat(2, 1fr);
              gap: 15px;
            }
            .tag-card {
              border: 2px solid #111111;
              border-radius: 8px;
              padding: 12px;
              background: #ffffff;
              box-sizing: border-box;
              page-break-inside: avoid;
            }
            .tag-body {
              display: flex;
              gap: 12px;
              align-items: center;
            }
            .qr-container {
              width: 64px;
              height: 64px;
              padding: 4px;
              border: 1px solid #e5e7eb;
              border-radius: 6px;
              background: #ffffff;
              display: flex;
              align-items: center;
              justify-content: center;
              flex-shrink: 0;
            }
            .qr-container svg {
              width: 100% !important;
              height: 100% !important;
            }
            .text-container {
              flex: 1;
              min-width: 0;
            }
            .tag-title {
              font-family: 'Montserrat', sans-serif;
              font-size: 10px;
              font-weight: 800;
              color: #111827;
              margin-bottom: 3px;
              line-height: 1.2;
              text-transform: uppercase;
            }
            .tag-meta {
              font-size: 8px;
              color: #4b5563;
              margin-bottom: 2px;
              font-weight: 600;
            }
            .tag-link {
              font-size: 7px;
              color: #005a36;
              font-family: monospace;
              font-weight: 700;
              margin-top: 4px;
            }
            .tag-footer {
              text-align: center;
              font-size: 7px;
              color: #9ca3af;
              margin-top: 10px;
              padding-top: 6px;
              border-top: 1px solid #f3f4f6;
              font-weight: 700;
              letter-spacing: 0.05em;
            }
            @media print {
              body {
                padding: 0;
              }
              .tag-card {
                border-color: #000000;
              }
            }
          </style>
        </head>
        <body>
          <div class="tags-grid">
            ${tagsHtml}
          </div>
          <script>
            window.onload = function() {
              setTimeout(function() {
                window.print();
                window.close();
              }, 300);
            }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const allSelected = qrAssets.length > 0 && selectedQR.length === qrAssets.length;

  return (
    <div className="flex flex-col gap-6">
      <div className="pb-4 border-b border-border">
        <h1 className="text-foreground text-2xl font-semibold tracking-tight mb-1">QR Tags</h1>
        <p className="text-muted-foreground text-sm">Pick assets and print their QR tags.</p>
      </div>

      <div className="flex flex-col lg:flex-row gap-5 items-start">
        <Card className="w-full lg:flex-1 min-w-0 overflow-hidden p-0 gap-0">
          <CardHeader className="px-5 py-4 border-b border-border flex-row items-center justify-between gap-3">
            <CardTitle className="text-sm font-semibold">Select Assets</CardTitle>
            {qrAssets.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-primary"
                onClick={() => setSelectedQR(allSelected ? [] : qrAssets.map(a => a.id))}
              >
                {allSelected ? "Clear Selection" : "Select All"}
              </Button>
            )}
          </CardHeader>

          {qrAssets.length === 0 ? (
            <div className="py-12 px-5 text-center text-sm text-muted-foreground">
              No active assets available for QR tagging.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {qrAssets.map(asset => {
                const isSelected = selectedQR.includes(asset.id);
                return (
                  <button
                    key={asset.id}
                    type="button"
                    role="checkbox"
                    aria-checked={isSelected}
                    onClick={() => toggleQR(asset.id)}
                    className={cn(
                      "w-full text-left flex items-center gap-3 px-5 py-3.5 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-[-2px]",
                      isSelected ? "bg-secondary" : "hover:bg-muted/40"
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors duration-150",
                        isSelected ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card"
                      )}
                    >
                      {isSelected && <Check className="size-3" strokeWidth={2.5} />}
                    </span>
                    <div className="flex-1 min-w-0 flex flex-col gap-1">
                      <p className="text-sm font-medium text-foreground truncate">{asset.name}</p>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                        <AssetTagBadge tag={asset.id} />
                        {asset.lab && <span>{asset.lab}</span>}
                        {asset.location && <span>{asset.location}</span>}
                      </div>
                    </div>
                    <QrCode className="size-4 text-muted-foreground shrink-0" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        <div className="w-full lg:w-80 shrink-0 flex flex-col gap-3">
          <Card className="flex-1 gap-0">
            <CardHeader className="pb-3 border-b border-border">
              <CardTitle className="text-sm font-semibold">Tag Preview</CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              {selectedQR.length === 0 ? (
                <div className="flex flex-col items-center py-8 text-muted-foreground gap-2 text-center">
                  <QrCode className="size-8 opacity-60" strokeWidth={1.5} aria-hidden="true" />
                  <p className="text-xs">Select assets to preview tags</p>
                </div>
              ) : (
                <div className="flex flex-col gap-3 max-h-80 overflow-y-auto pr-1">
                  {selectedQR.map(id => {
                    const a = qrAssets.find(x => x.id === id);
                    if (!a) return null;
                    return (
                      <div key={id} className="border border-foreground/70 rounded-lg p-3 bg-card">
                        <div className="flex gap-3 items-start">
                          <div className="size-14 bg-card rounded flex items-center justify-center shrink-0 p-1 border border-border">
                            <QRCodeSVG
                              id={`qr-svg-${a.id}`}
                              value={`https://adric.dlsu.edu.ph/assets/${a.id}`}
                              size={48}
                              bgColor="#ffffff"
                              fgColor="#111111"
                              level="M"
                            />
                          </div>
                          <div className="min-w-0 flex flex-col gap-0.5">
                            <p className="text-xs font-semibold text-foreground leading-snug break-words">{a.name}</p>
                            <p className="text-xs font-mono text-muted-foreground tabular-nums">{a.id}</p>
                            <p className="text-xs text-muted-foreground truncate">
                              {[a.lab, a.location].filter(Boolean).join(", ")}
                            </p>
                            <p className="text-xs text-primary font-mono truncate select-all">
                              adric.dlsu.edu.ph/assets/{a.id}
                            </p>
                          </div>
                        </div>
                        <p className="text-center text-xs text-muted-foreground mt-2 pt-2 border-t border-border">
                          DLSU CCS AdRIC BEGA
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Button
            type="button"
            disabled={selectedQR.length === 0}
            onClick={handlePrintTags}
            className="w-full min-h-11"
          >
            <Printer className="size-4" aria-hidden="true" />
            Print {selectedQR.length > 0 ? `${selectedQR.length} Tag${selectedQR.length > 1 ? "s" : ""}` : "Tags"}
          </Button>
        </div>
      </div>
    </div>
  );
}
