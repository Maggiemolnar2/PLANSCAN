// Client-side: turn one of Jackie's text replies into a real downloadable file.
// Cassidy returns only text, so the app generates the file in the browser. Each
// generator dynamically imports its (heavy) library so it loads only on demand.
export type DownloadFormat = "pdf" | "docx" | "pptx" | "xlsx";

export const FORMAT_META: Record<
  DownloadFormat,
  { label: string; ext: string; icon: string }
> = {
  pdf: { label: "PDF", ext: "pdf", icon: "picture_as_pdf" },
  docx: { label: "Word", ext: "docx", icon: "description" },
  pptx: { label: "PowerPoint", ext: "pptx", icon: "co_present" },
  xlsx: { label: "Excel", ext: "xlsx", icon: "table_chart" },
};

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// Split reply text into slides for PPTX. A markdown heading (#, ##, ###) starts
// a new slide; non-heading lines become that slide's bullets. Falls back to a
// single slide if there are no headings.
function toSlides(text: string): { title: string; bullets: string[] }[] {
  const lines = text.split(/\r?\n/);
  const slides: { title: string; bullets: string[] }[] = [];
  let current: { title: string; bullets: string[] } | null = null;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const heading = line.match(/^#{1,3}\s+(.*)$/);
    if (heading) {
      current = { title: heading[1], bullets: [] };
      slides.push(current);
    } else {
      if (!current) {
        current = { title: "Overview", bullets: [] };
        slides.push(current);
      }
      current.bullets.push(line.replace(/^[-*•]\s*/, ""));
    }
  }
  return slides.length ? slides : [{ title: "Response", bullets: text.split(/\r?\n/).filter(Boolean) }];
}

// Parse a markdown table into rows if the text is (mostly) a table; otherwise
// return each line as a single-column row.
function toRows(text: string): string[][] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const tableLines = lines.filter((l) => l.includes("|"));
  if (tableLines.length >= 2) {
    return tableLines
      .filter((l) => !/^\s*\|?[\s:|-]+\|?\s*$/.test(l)) // drop the |---|---| separator
      .map((l) =>
        l
          .replace(/^\s*\|/, "")
          .replace(/\|\s*$/, "")
          .split("|")
          .map((c) => c.trim()),
      );
  }
  return lines.map((l) => [l]);
}

export async function downloadReply(
  format: DownloadFormat,
  text: string,
  baseName = "jackie-response",
): Promise<void> {
  const name = `${baseName}.${FORMAT_META[format].ext}`;

  if (format === "pdf") {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "pt", format: "letter" });
    const margin = 54;
    const width = doc.internal.pageSize.getWidth() - margin * 2;
    const pageBottom = doc.internal.pageSize.getHeight() - margin;
    doc.setFontSize(11);
    const lines = doc.splitTextToSize(text, width) as string[];
    let y = margin;
    for (const line of lines) {
      if (y > pageBottom) {
        doc.addPage();
        y = margin;
      }
      doc.text(line, margin, y);
      y += 15;
    }
    saveBlob(doc.output("blob"), name);
    return;
  }

  if (format === "docx") {
    const { Document, Packer, Paragraph } = await import("docx");
    const doc = new Document({
      sections: [
        { children: text.split(/\r?\n/).map((line) => new Paragraph(line)) },
      ],
    });
    saveBlob(await Packer.toBlob(doc), name);
    return;
  }

  if (format === "pptx") {
    const PptxGenJS = (await import("pptxgenjs")).default;
    const pptx = new PptxGenJS();
    for (const s of toSlides(text)) {
      const slide = pptx.addSlide();
      slide.addText(s.title, { x: 0.5, y: 0.3, w: 9, h: 0.8, fontSize: 24, bold: true });
      if (s.bullets.length) {
        slide.addText(
          s.bullets.map((b) => ({ text: b, options: { bullet: true } })),
          { x: 0.7, y: 1.3, w: 8.6, h: 5, fontSize: 16, valign: "top" },
        );
      }
    }
    const blob = (await pptx.write({ outputType: "blob" })) as Blob;
    saveBlob(blob, name);
    return;
  }

  // xlsx
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.aoa_to_sheet(toRows(text));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Jackie");
  const out = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  saveBlob(
    new Blob([out], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    name,
  );
}
