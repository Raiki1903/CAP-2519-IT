/**
 * Asset remarks: the Remarks section of the asset detail modal. It lists the asset's remarks, newest first, and offers
 * an add box and delete buttons only where the server says this user may use them.
 * Layer: feature component. Called by features/assets/AssetDetailModal.tsx.
 * Calls: api/assets.api.ts listRemarks(), addRemark(), deleteRemark().
 * Used by: every role that opens an asset: TSG, the Secretary, the Director, a Lab Head, a Researcher, and the IT Admin.
 */
import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import type { AssetRemark } from "@shared/types/assets";
import { ASSET_REMARK_MAX_LENGTH } from "@shared/constants/assetRemarks";
import * as assetsApi from "@web/api/assets.api";
import { Alert, AlertDescription } from "@web/components/ui/alert";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@web/components/ui/dialog";
import { Button } from "@web/components/ui/button";
import { Label } from "@web/components/ui/label";
import { Textarea } from "@web/components/ui/textarea";

/** A remark's time, for example "Nov 8, 2026, 3:05 PM". */
const remarkTime = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

/**
 * Shows the asset's remarks and lets the user add or delete one when the server allows it (`canAdd`, and each
 * remark's `canDelete`), so the screen never works out roles itself. A delete asks for confirmation first. After an
 * add or a delete the list loads again. Refusals show the server's sentence.
 *
 * @param assetTag the asset's tag; the list loads again when it changes
 */
export function AssetRemarks({ assetTag }: { assetTag: string }) {
  const [remarks, setRemarks] = useState<AssetRemark[]>([]);
  const [canAdd, setCanAdd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<AssetRemark | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const load = async (tag: string, isCurrent: () => boolean = () => true) => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await assetsApi.listRemarks(tag);
      if (!isCurrent()) return;
      if (data.success) {
        setRemarks(data.remarks || []);
        setCanAdd(!!data.canAdd);
      } else {
        setLoadError(data.error || "Failed to load the remarks.");
      }
    } catch (err: any) {
      if (isCurrent()) setLoadError(err?.message || "Failed to load the remarks.");
    } finally {
      if (isCurrent()) setLoading(false);
    }
  };

  // A new asset starts empty, and an answer for the asset shown before is dropped.
  useEffect(() => {
    let current = true;
    setRemarks([]);
    setCanAdd(false);
    setDraft("");
    setAddError(null);
    load(assetTag, () => current);
    return () => { current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assetTag]);

  const add = async () => {
    setSaving(true);
    setAddError(null);
    try {
      const data = await assetsApi.addRemark(assetTag, draft.trim());
      if (!data.success) {
        setAddError(data.error || "The remark could not be saved. Please try again.");
        return;
      }
      setDraft("");
      await load(assetTag);
    } catch (err: any) {
      setAddError(err?.message || "The server could not be reached. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const closeDelete = () => { setToDelete(null); setDeleteError(null); };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const data = await assetsApi.deleteRemark(assetTag, toDelete.remarkId);
      if (!data.success) {
        setDeleteError(data.error || "The remark could not be deleted. Please try again.");
        return;
      }
      closeDelete();
      await load(assetTag);
    } catch (err: any) {
      setDeleteError(err?.message || "The server could not be reached. Please try again.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold text-foreground">Remarks</h3>

      {canAdd && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="asset-remark-draft" className="sr-only">Add a remark</Label>
          <Textarea
            id="asset-remark-draft"
            value={draft}
            onChange={e => setDraft(e.target.value)}
            maxLength={ASSET_REMARK_MAX_LENGTH}
            placeholder="Write a remark about this asset"
            className="text-sm min-h-20"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground tabular-nums">
              {draft.length}/{ASSET_REMARK_MAX_LENGTH}
            </span>
            <Button type="button" size="sm" disabled={saving || !draft.trim()} onClick={add}>
              {saving ? "Saving..." : "Add Remark"}
            </Button>
          </div>
          {addError && (
            <Alert variant="destructive">
              <AlertDescription>{addError}</AlertDescription>
            </Alert>
          )}
        </div>
      )}

      <div className="max-h-56 overflow-y-auto divide-y divide-border text-xs text-muted-foreground">
        {loading && remarks.length === 0 ? (
          <p className="py-2">Loading remarks...</p>
        ) : loadError ? (
          <Alert variant="destructive">
            <AlertDescription>{loadError}</AlertDescription>
          </Alert>
        ) : remarks.length === 0 ? (
          <p className="py-2">No remarks yet.</p>
        ) : (
          remarks.map(r => (
            <div key={r.remarkId} className="py-2.5 first:pt-0 last:pb-0 flex flex-col gap-1">
              <div className="flex justify-between items-center gap-2">
                <span className="font-medium text-foreground">{r.author.name}</span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <span className="text-xs text-muted-foreground tabular-nums">{remarkTime(r.createdAt)}</span>
                  {r.canDelete && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground hover:text-destructive"
                      title="Delete remark"
                      aria-label="Delete remark"
                      onClick={() => setToDelete(r)}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  )}
                </span>
              </div>
              <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap break-words">
                {r.text}
              </p>
            </div>
          ))
        )}
      </div>

      <Dialog open={toDelete !== null} onOpenChange={open => { if (!open) closeDelete(); }}>
        {/* z-[60]: this opens over AssetDetailModal's dialog content. */}
        <DialogContent className="max-w-md z-[60]" overlayClassName="z-[60]" onEscapeKeyDown={e => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle>Delete this remark?</DialogTitle>
            <DialogDescription>
              The remark by <span className="font-medium text-foreground">{toDelete?.author.name}</span> will no longer show on {assetTag}.
            </DialogDescription>
          </DialogHeader>
          {toDelete && (
            <p className="text-sm text-foreground bg-muted/50 border border-border rounded-md px-3 py-2 whitespace-pre-wrap break-words max-h-32 overflow-y-auto">
              {toDelete.text}
            </p>
          )}
          {deleteError && (
            <Alert variant="destructive">
              <AlertDescription>{deleteError}</AlertDescription>
            </Alert>
          )}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" size="sm" disabled={deleting} onClick={closeDelete}>Cancel</Button>
            <Button type="button" variant="destructive" size="sm" disabled={deleting} onClick={confirmDelete}>
              {deleting ? "Deleting..." : "Delete Remark"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
