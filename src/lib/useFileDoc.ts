"use client";

import { useCallback, useEffect, useState } from "react";
import { loadDocument, type LoadedDocument } from "@/lib/loadDocument";
import { ACCEPTED_TYPES, MAX_FILE_BYTES } from "@/lib/options";

/** One upload slot: validates the picked file and renders it into page images. */
export function useFileDoc() {
  const [file, setFile] = useState<File | null>(null);
  const [doc, setDoc] = useState<LoadedDocument | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) return;
    const signal = { cancelled: false };
    let loaded: LoadedDocument | null = null;
    loadDocument(file, { signal })
      .then((d) => {
        if (signal.cancelled) return d.dispose();
        loaded = d;
        setDoc(d);
      })
      .catch(() => {
        if (!signal.cancelled) {
          setError("Could not read this file. Is it a valid PDF or image?");
          setFile(null);
          setDoc(null);
        }
      })
      .finally(() => !signal.cancelled && setLoading(false));
    return () => {
      signal.cancelled = true;
      loaded?.dispose();
    };
  }, [file]);

  const pick = useCallback((f: File | undefined) => {
    setError(null);
    setDoc(null);
    if (!f) return setFile(null);
    if (!(ACCEPTED_TYPES as readonly string[]).includes(f.type)) {
      return setError("Only PDF, JPG, PNG or WEBP files are supported.");
    }
    if (f.size > MAX_FILE_BYTES) {
      return setError(`File is too large (max ${MAX_FILE_BYTES / 1024 / 1024} MB).`);
    }
    setLoading(true);
    setFile(f);
  }, []);

  const clear = useCallback(() => {
    setError(null);
    setDoc(null);
    setFile(null);
    setLoading(false);
  }, []);

  return { file, doc, loading, error, pick, clear };
}

export type FileSlot = ReturnType<typeof useFileDoc>;
