import i18n, { currentLanguage } from "@/locales/i18n";
import type { SavedRun } from "@up-rent/shared";
import pdfMake from "pdfmake/build/pdfmake";
import fonts from "pdfmake/build/vfs_fonts";
import { optimizationReport } from "./report";

pdfMake.addVirtualFileSystem(fonts);

export function downloadOptimizationPdf(run: SavedRun, preview: boolean) {
  const t = i18n.getFixedT(currentLanguage());
  const planName = run.name?.trim() || t("results");
  const safeName = Array.from(
    planName.replace(/[<>:"/\\|?*\p{Cc}\p{Cf}]/gu, "-"),
  )
    .slice(0, 55)
    .join("");
  const fileName = `UP RENT - ${safeName} - ${run.createdAt.slice(0, 10)}.pdf`;
  return pdfMake
    .createPdf(optimizationReport(run, preview, t))
    .download(fileName);
}
