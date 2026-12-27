/**
 * Delete asset dialog: Staff confirm the permanent removal of an asset from the registry.
 * Layer: feature component. Called by pages/staff/InventoryPage.tsx.
 * Calls: api/assets.api.ts deleteAsset(), state/serverData.tsx syncFromDb().
 * Used by: Staff inventory.
 */
import { useState } from "react";
import { useServerData } from "@web/state/serverData";
import * as assetsApi from "@web/api/assets.api";
import { Alert, AlertDescription } from "@web/components/ui/alert";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@web/components/ui/dialog";
import { Button } from "@web/components/ui/button";

/**
 * Asks for confirmation, then deletes the asset through assetsApi.deleteAsset(). On success it
 * reloads the shared lists, closes, and calls onDeleted; on failure it stays open with the error.
 *
 * @param assetToDelete the asset tag to delete; the dialog is open while this is not null
 * @param onClose closes the dialog (Cancel, outside click, or after a successful delete)
 * @param onDeleted reloads the caller's own asset list
 */
// TODO(H-03): a delete either wipes the asset's whole history or, if it has an inspection report, fails on a foreign key. Any Staff account can call it until issue #41 decides who may. Retiring instead of deleting is issue #69.
export function DeleteAssetDialog({
  assetToDelete,
  onClose,
  onDeleted,
}: {
  assetToDelete: string | null;
  onClose: () => void;
  onDeleted: () => Promise<void>;
}) {
  const { syncFromDb } = useServerData();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDeleteConfirm = async () => {
    if (!assetToDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const result = await assetsApi.deleteAsset(assetToDelete);
      if (!result.success) {
        throw new Error(result.error || "Delete failed");
      }
      syncFromDb();
      onClose();
      await onDeleted();
    } catch (err: any) {
      console.error("Asset delete failed:", err);
      setDeleteError(err.message || "Could not reach the server. Please try again.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog open={assetToDelete !== null} onOpenChange={open => { if (!open) { onClose(); setDeleteError(null); } }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Confirm Asset Deletion</DialogTitle>
          <DialogDescription>
            Are you sure you want to permanently delete asset{" "}
            <span className="font-mono font-semibold text-foreground">{assetToDelete}</span> from the AdRIC registry? This action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        {deleteError && (
          <Alert variant="destructive">
            <AlertDescription>{deleteError}</AlertDescription>
          </Alert>
        )}
        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => { onClose(); setDeleteError(null); }}>
            Cancel
          </Button>
          <Button type="button" variant="destructive" size="sm" disabled={deleting} onClick={handleDeleteConfirm}>
            {deleting ? "Deleting..." : "Delete Asset"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
