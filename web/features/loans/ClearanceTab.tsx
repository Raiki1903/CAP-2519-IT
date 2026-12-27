/**
 * The Clearance tab of the Asset Loans page: the people who have borrowed, with a button to prepare each one's clearance record.
 * Layer: feature component. Called by pages/staff/LoansPage.tsx. Calls components/ui, clearanceRows.ts.
 * Used by: TSG, to open the printable Asset Return and Clearance Record (/staff/clearance/:userId) in a new tab.
 */
import { ClipboardCheck } from "lucide-react";
import { Button } from "@web/components/ui/button";
import { Card } from "@web/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@web/components/ui/table";
import type { ClearanceRow } from "./clearanceRows";

/**
 * Lists the borrowers, one row each. The record page works out cleared or not cleared itself, from the server.
 *
 * @param rows the borrowers to show, already filtered by the search box
 * @param searching true when the search box has text, so an empty list reads as "no match"
 */
export function ClearanceTab({ rows, searching }: { rows: ClearanceRow[]; searching: boolean }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="size-4 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold text-foreground">Clearance Records</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          People who have borrowed assets. Prepare a borrower's Asset Return and Clearance Record to print it.
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="p-6 text-center text-sm text-muted-foreground bg-muted/30 border border-dashed border-border rounded-xl">
          {searching ? "No borrowers match your filter." : "No one has borrowed equipment yet."}
        </div>
      ) : (
        <Card className="overflow-hidden p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Borrower</TableHead>
                <TableHead>Open loans</TableHead>
                <TableHead>Loans on record</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.userId}>
                  <TableCell className="font-semibold text-foreground">{r.name}</TableCell>
                  <TableCell className="font-mono tabular-nums text-foreground">{r.openLoans}</TableCell>
                  <TableCell className="font-mono tabular-nums text-muted-foreground">{r.loansOnRecord}</TableCell>
                  <TableCell>
                    <Button
                      size="sm"
                      onClick={() => window.open(`/staff/clearance/${r.userId}`, "_blank")}
                    >
                      Prepare Clearance Record
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
