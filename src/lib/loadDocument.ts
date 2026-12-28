"use client";

export type LoadedDocument = {
  /** One image data-URL / object-URL per page. */
  pages: { src: string; width: number; height: number }[];
  /** Call to free object URLs. */
  dispose: () => void;
};

/**
 * Turn an uploaded File into a list of page images. PDFs are rasterised with
 * pdf.js; images become a single page. The same output feeds both the
 * customer preview and (later) the admin print view.
 */
export async function loadDocument(
  file: File,
  opts: { scale?: number; signal?: { cancelled: boolean } } = {},
): Promise<LoadedDocument> {
  if (file.type.startsWith("image/")) {
    const url = URL.createObjectURL(file);
    const size = await new Promise<{ w: number; h: number }>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
      img.onerror = () => reject(new Error("Could not read this image"));
      img.src = url;
    });
    return {
      pages: [{ src: url, width: size.w, height: size.h }],
      dispose: () => URL.revokeObjectURL(url),
    };
  }

  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();

  const data = new Uint8Array(await file.arrayBuffer());
  const task = pdfjs.getDocument({ data });
  const pdf = await task.promise;
  const scale = opts.scale ?? 1.2;
  const pages: LoadedDocument["pages"] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    if (opts.signal?.cancelled) break;
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    await page.render({ canvas, viewport }).promise;
    pages.push({
      src: canvas.toDataURL("image/jpeg", 0.85),
      width: canvas.width,
      height: canvas.height,
    });
  }
  void task.destroy();

  return { pages, dispose: () => {} };
}
