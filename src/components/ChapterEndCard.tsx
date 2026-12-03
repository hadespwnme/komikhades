"use client";

import type { RefObject } from "react";
import type { Chapter } from "@/types/comic";

interface Props {
  comicTitle: string;
  thumbnail: string;
  currentChapter: string;
  nextChapter?: Pick<Chapter, "number" | "date">;
  onNext: () => void;
  loading: boolean;
  endRef: RefObject<HTMLDivElement | null>;
}

export default function ChapterEndCard({
  comicTitle,
  thumbnail,
  currentChapter,
  nextChapter,
  onNext,
  loading,
  endRef,
}: Props) {
  return (
    <div ref={endRef} className="mx-auto w-full max-w-2xl px-4 pb-24 pt-8">
      <div className="rounded-2xl border border-border bg-surface p-4 shadow-xl sm:p-5">
        <p className="text-center text-xs font-semibold uppercase tracking-[0.16em] text-muted">
          Selesai baca Chapter {currentChapter}
        </p>

        {nextChapter ? (
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-border bg-surface2 p-3 sm:gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={thumbnail}
              alt={comicTitle}
              className="h-20 w-14 shrink-0 rounded-lg object-cover sm:h-24 sm:w-16"
              loading="lazy"
              referrerPolicy="no-referrer"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted">Selanjutnya</p>
              <p className="truncate text-base font-semibold text-text">Chapter {nextChapter.number}</p>
              <p className="mt-1 text-xs text-muted">Rilis {relativeDate(nextChapter.date)}</p>
            </div>
            <button
              type="button"
              onClick={onNext}
              disabled={loading}
              className="btn-gold min-h-11 shrink-0 rounded-lg px-2.5 text-[11px] sm:px-3"
            >
              {loading ? "Memuat..." : "Selanjutnya"}
            </button>
          </div>
        ) : (
          <p className="mt-4 text-center text-sm text-muted">Ini adalah chapter terbaru.</p>
        )}
      </div>
    </div>
  );
}

function relativeDate(value: string): string {
  if (!value) return "—";
  const parts = value.split("/");
  if (parts.length !== 3) return value;
  const date = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
  const days = Math.max(0, Math.floor((Date.now() - date.getTime()) / 86400000));
  if (days < 1) return "hari ini";
  if (days < 7) return `${days} hari lalu`;
  if (days < 30) return `${Math.floor(days / 7)} minggu lalu`;
  if (days < 365) return `${Math.floor(days / 30)} bulan lalu`;
  return `${Math.floor(days / 365)} tahun lalu`;
}
