"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useReadingProgress } from "@/hooks/useReadingProgress";
import FloatingDock from "@/components/FloatingDock";
import ChapterEndCard from "@/components/ChapterEndCard";
import type { Chapter, ReadingProgress } from "@/types/comic";
import {
  nextSyncDelay,
  shouldAdvancePosition,
  shouldNavigateToNext,
  shouldTriggerInfinity,
} from "@/lib/reading-progress-sync";

interface Props {
  comicSlug: string;
  comicTitle: string;
  thumbnail: string;
  chapter: Chapter;
  pages: string[];
  prevChapter?: Chapter;
  nextChapter?: Chapter;
  allChapters: { slug: string; number: string }[];
}

interface LoadedChapter {
  slug: string;
  number: string;
  pages: string[];
}

interface ReadingPosition {
  chapterSlug: string;
  chapterNumber: string;
  page: number;
}

const INFINITY_STORAGE_KEY = "komikhades_infinity";

export default function ReaderClient({
  comicSlug,
  comicTitle,
  thumbnail,
  chapter,
  pages,
  prevChapter,
  nextChapter,
  allChapters,
}: Props) {
  const { setChapterProgress } = useReadingProgress();
  const initialSection = { slug: chapter.slug, number: chapter.number, pages };
  const [sections, setSections] = useState<LoadedChapter[]>([initialSection]);
  const [position, setPosition] = useState<ReadingPosition>({
    chapterSlug: chapter.slug,
    chapterNumber: chapter.number,
    page: 0,
  });
  const [infinityOn, setInfinityOn] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return localStorage.getItem(INFINITY_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [loadingNext, setLoadingNext] = useState(false);
  const [hasUserScrolled, setHasUserScrolled] = useState(false);
  const pageRefs = useRef(new Map<string, HTMLDivElement>());
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);
  const hasUserScrolledRef = useRef(false);
  const positionRef = useRef(position);
  const pendingProgressRef = useRef<ReadingProgress | null>(null);
  const lastSyncedChapterRef = useRef<string | null>(null);
  const lastCloudSyncAtRef = useRef(0);
  const cloudSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const lastLoadedIndex = allChapters.findIndex((item) => item.slug === sections[sections.length - 1]?.slug);
  const nextToLoad = allChapters[lastLoadedIndex + 1];
  const activeIndex = allChapters.findIndex((item) => item.slug === position.chapterSlug);
  const activeNextSlug = allChapters[activeIndex + 1]?.slug ?? nextChapter?.slug;

  const syncProgressToCloud = useCallback(async (entry: ReadingProgress) => {
    pendingProgressRef.current = null;
    lastSyncedChapterRef.current = entry.lastChapter;
    lastCloudSyncAtRef.current = Date.now();
    const { upsertHistory } = await import("@/lib/actions");
    await upsertHistory(
      comicSlug,
      comicTitle,
      thumbnail,
      entry.lastChapter,
      entry.lastChapterNum,
      entry.lastPage
    ).catch(() => {});
  }, [comicSlug, comicTitle, thumbnail]);

  const scheduleCloudSync = useCallback((entry: ReadingProgress) => {
    pendingProgressRef.current = entry;
    const chapterChanged = lastSyncedChapterRef.current !== entry.lastChapter;

    // Chapter transitions sync immediately; page progress is throttled.
    if (chapterChanged || !lastCloudSyncAtRef.current) {
      if (cloudSyncTimerRef.current) clearTimeout(cloudSyncTimerRef.current);
      cloudSyncTimerRef.current = null;
      void syncProgressToCloud(entry);
      return;
    }

    if (!cloudSyncTimerRef.current) {
      cloudSyncTimerRef.current = setTimeout(() => {
        cloudSyncTimerRef.current = null;
        const pending = pendingProgressRef.current;
        if (pending) void syncProgressToCloud(pending);
      }, nextSyncDelay(lastCloudSyncAtRef.current, Date.now()));
    }
  }, [syncProgressToCloud]);

  const flushCloudProgress = useCallback(async () => {
    if (cloudSyncTimerRef.current) clearTimeout(cloudSyncTimerRef.current);
    cloudSyncTimerRef.current = null;
    if (pendingProgressRef.current) await syncProgressToCloud(pendingProgressRef.current);
  }, [syncProgressToCloud]);

  // Flush the latest progress when the reader is backgrounded or closed.
  useEffect(() => {
    const flush = () => {
      void flushCloudProgress();
    };
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", handleVisibility);
      flush();
    };
  }, [flushCloudProgress]);

  // Save progress locally immediately and sync cloud progress without debounce starvation.
  useEffect(() => {
    const entry: ReadingProgress = {
      lastChapter: position.chapterSlug,
      lastChapterNum: position.chapterNumber,
      lastPage: position.page,
      updatedAt: Date.now(),
    };
    setChapterProgress(comicSlug, entry);
    scheduleCloudSync(entry);
  }, [comicSlug, position, scheduleCloudSync, setChapterProgress]);

  // Track the chapter and page currently visible.
  useEffect(() => {
    if (sections.every((section) => section.pages.length === 0)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const element = entry.target as HTMLDivElement;
          const nextPosition = {
            chapterSlug: element.dataset.chapterSlug ?? chapter.slug,
            chapterNumber: element.dataset.chapterNumber ?? chapter.number,
            page: Number(element.dataset.page ?? 0),
          };
          if (!shouldAdvancePosition(nextPosition, positionRef.current, allChapters.map((item) => item.slug))) return;
          positionRef.current = nextPosition;
          setPosition(nextPosition);
        });
      },
      { threshold: 0.3 }
    );
    pageRefs.current.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [chapter.number, chapter.slug, sections]);

  // Do not let the initial observer callback advance the chapter before the reader moves.
  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY <= 80 || hasUserScrolledRef.current) return;
      hasUserScrolledRef.current = true;
      setHasUserScrolled(true);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Keep refresh/resume on the chapter currently visible in infinity mode.
  useEffect(() => {
    if (!infinityOn || position.chapterSlug === chapter.slug) return;
    const nextUrl = `/comic/${encodeURIComponent(comicSlug)}/${encodeURIComponent(position.chapterSlug)}`;
    if (window.location.pathname !== nextUrl) {
      window.history.replaceState(window.history.state, "", nextUrl);
    }
  }, [chapter.slug, comicSlug, infinityOn, position.chapterSlug]);

  const loadNextChapter = async () => {
    if (!nextToLoad || loadingRef.current) return;
    loadingRef.current = true;
    setLoadingNext(true);

    if (shouldNavigateToNext(sections.length, Boolean(nextToLoad))) {
      const current = positionRef.current;
      const entry: ReadingProgress = {
        lastChapter: current.chapterSlug,
        lastChapterNum: current.chapterNumber,
        lastPage: current.page,
        updatedAt: Date.now(),
      };
      setChapterProgress(comicSlug, entry);
      pendingProgressRef.current = entry;
      try {
        await flushCloudProgress();
      } finally {
        window.location.replace(`/comic/${encodeURIComponent(comicSlug)}/${encodeURIComponent(nextToLoad.slug)}`);
      }
      return;
    }
  };

  // Load the next chapter before the reader reaches the end.
  useEffect(() => {
    if (!infinityOn || !hasUserScrolled || !nextToLoad || !loadMoreRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => shouldTriggerInfinity(entry.isIntersecting, hasUserScrolledRef.current))) return;
        void loadNextChapter();
      },
      { rootMargin: "0px" }
    );
    observer.observe(loadMoreRef.current);
    return () => observer.disconnect();
  }, [hasUserScrolled, infinityOn, nextToLoad?.slug, sections.length]);

  const handleInfinityChange = (enabled: boolean) => {
    setInfinityOn(enabled);
    try {
      localStorage.setItem(INFINITY_STORAGE_KEY, String(enabled));
    } catch {
      // Ignore storage errors; the current session still follows the toggle.
    }
    if (!enabled) {
      const currentSection = sections.find((section) => section.slug === position.chapterSlug) ?? initialSection;
      const currentUrl = `/comic/${encodeURIComponent(comicSlug)}/${encodeURIComponent(currentSection.slug)}`;
      if (window.location.pathname !== currentUrl) {
        window.history.replaceState(window.history.state, "", currentUrl);
      }
      setSections([currentSection]);
      const nextPosition = {
        chapterSlug: currentSection.slug,
        chapterNumber: currentSection.number,
        page: position.page,
      };
      positionRef.current = nextPosition;
      setPosition(nextPosition);
    }
  };

  return (
    <div className="min-h-screen bg-bg" style={{ fontFamily: "'Poppins', sans-serif" }}>
      {sections[0].pages.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-screen gap-4 text-muted px-4">
          <div className="w-14 h-14 rounded-2xl bg-surface2 flex items-center justify-center text-2xl">⚠️</div>
          <div className="text-center">
            <p className="text-text font-medium mb-1">Gagal memuat gambar</p>
            <p className="text-sm">Coba refresh halaman</p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col">
          {sections.map((section) => (
            <section key={section.slug} aria-label={`Chapter ${section.number}`}>
              {section.pages.map((src, idx) => {
                const refKey = `${section.slug}:${idx}`;
                return (
                  <div
                    key={refKey}
                    ref={(element) => {
                      if (element) pageRefs.current.set(refKey, element);
                      else pageRefs.current.delete(refKey);
                    }}
                    data-chapter-slug={section.slug}
                    data-chapter-number={section.number}
                    data-page={idx}
                    className="relative w-full"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`Chapter ${section.number}, halaman ${idx + 1}`}
                      className="reader-img"
                      loading={idx < 2 && section === sections[0] ? "eager" : "lazy"}
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = "none";
                      }}
                    />
                  </div>
                );
              })}
              <div className="h-32" />
            </section>
          ))}

          <ChapterEndCard
            endRef={loadMoreRef}
            comicTitle={comicTitle}
            thumbnail={thumbnail}
            currentChapter={position.chapterNumber}
            nextChapter={nextChapter}
            onNext={() => void loadNextChapter()}
            loading={loadingNext}
          />
        </div>
      )}

      <FloatingDock
        comicSlug={comicSlug}
        comicTitle={comicTitle}
        chapterNumber={position.chapterNumber}
        prevChapterSlug={prevChapter?.slug}
        nextChapterSlug={activeNextSlug}
        allChapters={allChapters}
        infinityOn={infinityOn}
        onInfinityChange={handleInfinityChange}
      />
    </div>
  );
}
