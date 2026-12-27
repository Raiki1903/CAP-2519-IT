/**
 * Reference Data: TSG and the Secretary keep the lists the forms offer: asset categories, labs, and funding sources.
 * Layer: page. Called by app/routes.tsx at /staff/reference-data.
 * Calls: features/reference/CategoriesSection.tsx, LabsSection.tsx, and FundingSourcesSection.tsx.
 * Used by: TSG and the Secretary (the Staff view). The server refuses every other role (403).
 */
import { useState } from "react";
import { PAGE_TITLES } from "@shared/constants/pageTitles";
import { CategoriesSection } from "@web/features/reference/CategoriesSection";
import { LabsSection } from "@web/features/reference/LabsSection";
import { FundingSourcesSection } from "@web/features/reference/FundingSourcesSection";
import { Alert, AlertDescription } from "@web/components/ui/alert";
import { Button } from "@web/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@web/components/ui/tabs";
import { CheckCircle2 } from "lucide-react";

/** The page's three tabs. */
type Section = "categories" | "labs" | "funding";

const SECTIONS: { key: Section; label: string; about: string }[] = [
  { key: "categories", label: "Categories", about: "Asset categories, their useful life for the present value, and whether new assets may use them." },
  { key: "labs", label: "Labs", about: "Research labs, their campus, and the short code their asset tags start with." },
  { key: "funding", label: "Funding Sources", about: "Where an asset's or a project's money came from." },
];

/**
 * Three tabs, each a table with Add and Edit dialogs. A save shows a plain sentence at the top; a refusal shows the
 * server's sentence in the dialog. Takes no props.
 */
export function ReferenceDataPage() {
  const [section, setSection] = useState<Section>("categories");
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <div className="pb-4 border-b border-border">
        <h1 className="text-foreground text-2xl font-semibold tracking-tight mb-1">{PAGE_TITLES.referenceData}</h1>
        <p className="text-muted-foreground text-sm">{SECTIONS.find(s => s.key === section)!.about}</p>
      </div>

      {notice && (
        <Alert variant="success">
          <CheckCircle2 className="size-4" aria-hidden="true" />
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{notice}</span>
            <Button
              type="button"
              variant="link"
              size="sm"
              onClick={() => setNotice(null)}
              className="h-auto p-0 text-xs text-current"
            >
              Dismiss
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <Tabs value={section} onValueChange={value => { setSection(value as Section); setNotice(null); }} className="gap-4">
        <TabsList>
          {SECTIONS.map(s => (
            <TabsTrigger key={s.key} value={s.key} className="text-xs">
              {s.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="categories"><CategoriesSection onNotice={setNotice} /></TabsContent>
        <TabsContent value="labs"><LabsSection onNotice={setNotice} /></TabsContent>
        <TabsContent value="funding"><FundingSourcesSection onNotice={setNotice} /></TabsContent>
      </Tabs>
    </div>
  );
}
