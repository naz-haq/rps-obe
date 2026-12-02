"use client";

import { useEffect, useRef, useState } from "react";

/** Area unggah berkas baku: klik untuk memilih, hint format/ukuran, pratinjau gambar, validasi ukuran di klien. */
export function FileField({
  name,
  accept,
  maxMb,
  hint,
  onError,
}: {
  name: string;
  accept: string;
  maxMb: number;
  hint: string;
  onError?: (pesan: string | null) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const urlRef = useRef<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
  }, []);

  const pilih = (f: File | null) => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setPreview(null);
    if (f && f.size > maxMb * 1024 * 1024) {
      onError?.(`Ukuran berkas melebihi ${maxMb} MB.`);
      if (ref.current) ref.current.value = "";
      setFile(null);
      return;
    }
    onError?.(null);
    setFile(f);
    if (f && f.type.startsWith("image/")) {
      urlRef.current = URL.createObjectURL(f);
      setPreview(urlRef.current);
    }
  };

  return (
    <label className="flex cursor-pointer items-center gap-3.5 rounded-xl border border-dashed border-border-strong bg-surface-2/80 p-4 transition hover:border-brand-400 hover:bg-brand-50/30">
      <input
        ref={ref}
        type="file"
        name={name}
        accept={accept}
        className="sr-only"
        onChange={(e) => pilih(e.target.files?.[0] ?? null)}
      />
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element -- pratinjau blob lokal
        <img src={preview} alt="" className="h-14 w-14 rounded-md border border-border bg-white object-contain" />
      ) : (
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700" aria-hidden="true">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 16V4m-4.5 4.5L12 4l4.5 4.5" />
            <path d="M4 16v2.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V16" />
          </svg>
        </span>
      )}
      <span className="min-w-0 text-sm">
        {file ? (
          <>
            <span className="block truncate font-semibold text-ink">{file.name}</span>
            <span className="text-xs text-muted">{(file.size / 1024).toFixed(0)} KB · klik untuk mengganti</span>
          </>
        ) : (
          <>
            <span className="block text-[13px] font-semibold text-brand-700">Pilih berkas dari komputer</span>
            <span className="text-xs text-muted">{hint}</span>
          </>
        )}
      </span>
    </label>
  );
}
