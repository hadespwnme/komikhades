"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { signOut } from "@/lib/actions";
import type { User } from "@supabase/supabase-js";

interface SearchSuggestion {
  slug: string;
  title: string;
  thumbnail: string;
  latest_chapter: string;
}

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchSuggestion[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [desktopSearchOpen, setDesktopSearchOpen] = useState(false);

  const segments = pathname.split("/").filter(Boolean);
  const isReader = segments[0] === "comic" && segments.length === 3;

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const query = searchQuery.trim();
    if (query.length < 3) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchLoading(true);
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Search failed");
        const data = await response.json() as { results?: SearchSuggestion[] };
        setSearchResults(data.results ?? []);
      } catch {
        if (!controller.signal.aborted) setSearchResults([]);
      } finally {
        if (!controller.signal.aborted) setSearchLoading(false);
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setSearchResults([]);
      router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const handleSignOut = async () => {
    setMenuOpen(false);
    await signOut();
    router.refresh();
  };

  if (isReader) return null;

  const avatar = user?.user_metadata?.avatar_url as string | undefined;
  const name = (user?.user_metadata?.full_name ?? user?.email ?? "") as string;

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-bg/80 backdrop-blur-md">
      <div className={`${mobileSearchOpen ? "hidden md:flex" : "flex"} max-w-6xl mx-auto px-4 md:px-6 lg:px-4 h-14 items-center justify-between gap-3 md:gap-5`}>
        {/* Logo + Search */}
        <div className="flex items-center gap-4 flex-1 min-w-0">
          <Link href="/" className="flex-shrink-0">
            <span
              className="text-accent hover:text-accent2 transition-colors duration-200"
              style={{ fontFamily: "'Press Start 2P', cursive", fontSize: "13px", letterSpacing: "0.05em" }}
            >
              KOMIKHADES
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileSearchOpen(true)}
            aria-label="Buka pencarian"
            className="md:hidden ml-auto flex h-11 w-11 items-center justify-center rounded-full bg-surface2 text-accent transition-colors hover:bg-surface3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </button>

        </div>

        {/* Right side */}
        <div className="flex items-center gap-2 md:gap-3 flex-shrink-0">
          <button
            type="button"
            onClick={() => setDesktopSearchOpen(true)}
            aria-label="Buka pencarian"
            className="hidden h-11 w-11 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface2 hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent md:flex"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </button>

          {user && (
            <Link
              href="/library"
              className={`min-h-11 px-3 py-1.5 rounded-lg text-sm transition-all duration-150 ${
                pathname === "/library"
                  ? "text-accent bg-accent/10"
                  : "text-muted hover:text-text hover:bg-surface2"
              }`}
              style={{ fontFamily: "'Poppins', sans-serif" }}
            >
              Library
            </Link>
          )}

          {loading ? (
            <div className="w-8 h-8 rounded-full bg-surface2 animate-pulse" />
          ) : user ? (
            <div className="relative">
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="w-11 h-11 p-1 rounded-full overflow-hidden border-2 border-border hover:border-accent transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                aria-label="Akun"
              >
                {avatar ? (
                  <Image src={avatar} alt={name} width={32} height={32} className="object-cover" unoptimized />
                ) : (
                  <div className="w-full h-full bg-accent flex items-center justify-center text-white text-xs font-bold">
                    {name.charAt(0).toUpperCase()}
                  </div>
                )}
              </button>

              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 top-10 z-50 w-48 bg-surface border border-border rounded-xl shadow-2xl overflow-hidden"
                    style={{ fontFamily: "'Poppins', sans-serif" }}>
                    <div className="px-4 py-3 border-b border-border">
                      <p className="text-xs text-text font-medium truncate">{name}</p>
                      <p className="text-[11px] text-muted truncate">{user.email}</p>
                    </div>
                    <Link href="/library" onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 px-4 py-2.5 text-sm text-muted hover:text-text hover:bg-surface2 transition-colors">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                      </svg>
                      Library
                    </Link>
                    <button onClick={handleSignOut}
                      className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-400 hover:bg-surface2 transition-colors">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                      </svg>
                      Logout
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <button
              onClick={() => router.push("/login")}
              className="min-h-11 flex items-center gap-1 px-2.5 py-1 rounded-lg btn-gold text-xs"
              style={{ fontFamily: "'Poppins', sans-serif" }}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12.545 10.239v3.821h5.445c-.712 2.315-2.647 3.972-5.445 3.972a6.033 6.033 0 110-12.064c1.498 0 2.866.549 3.921 1.453l2.814-2.814A9.969 9.969 0 0012.545 2C7.021 2 2.543 6.477 2.543 12s4.478 10 10.002 10c8.396 0 10.249-7.85 9.426-11.748l-9.426-.013z"/>
              </svg>
              Login
            </button>
          )}
        </div>
      </div>

      {desktopSearchOpen && (
        <>
          <button
            type="button"
            aria-label="Tutup pencarian"
            onClick={() => setDesktopSearchOpen(false)}
            className="fixed inset-0 z-40 hidden cursor-default bg-black/60 md:block"
          />
          <div className="absolute left-1/2 top-full z-50 hidden w-[min(640px,calc(100vw-2rem))] -translate-x-1/2 pt-3 md:block">
            <div className="rounded-2xl border border-border bg-bg p-4 shadow-2xl" style={{ fontFamily: "'Poppins', sans-serif" }}>
              <form onSubmit={handleSearch} className="relative">
                <div className="flex h-14 items-center rounded-xl bg-surface2 px-4">
                  <svg className="h-6 w-6 shrink-0 text-[#f5c518]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    type="text"
                    autoFocus
                    placeholder="Cari judul manga..."
                    value={searchQuery}
                    onChange={(e) => {
                      const value = e.target.value;
                      setSearchQuery(value);
                      if (value.trim().length < 3) {
                        setSearchResults([]);
                        setSearchLoading(false);
                      }
                    }}
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={searchQuery.trim().length >= 3}
                    aria-controls="desktop-search-suggestions"
                    className="min-w-0 flex-1 bg-transparent px-3 py-2 text-base text-text placeholder:text-muted focus:outline-none"
                  />
                </div>

                {searchQuery.trim().length >= 3 && (
                  <div
                    id="desktop-search-suggestions"
                    role="listbox"
                    className="absolute left-0 right-0 top-full z-10 mt-3 overflow-hidden rounded-xl border border-border bg-surface shadow-2xl"
                  >
                    {searchLoading ? (
                      <p className="px-4 py-3 text-xs text-muted">Mencari...</p>
                    ) : searchResults.length > 0 ? (
                      searchResults.map((comic) => (
                        <Link
                          key={comic.slug}
                          href={`/comic/${comic.slug}`}
                          role="option"
                          onClick={() => {
                            setSearchResults([]);
                            setDesktopSearchOpen(false);
                          }}
                          className="flex items-center gap-3 border-b border-border px-3 py-2.5 last:border-0 hover:bg-surface2"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={comic.thumbnail} alt="" className="h-10 w-7 rounded object-cover" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm text-text">{comic.title}</span>
                            <span className="block text-[11px] text-muted">Chapter {comic.latest_chapter}</span>
                          </span>
                        </Link>
                      ))
                    ) : (
                      <p className="px-4 py-3 text-xs text-muted">Komik tidak ditemukan</p>
                    )}
                  </div>
                )}
              </form>
            </div>
          </div>
        </>
      )}

      {mobileSearchOpen && (
        <div className="md:hidden flex items-center gap-2 border-t border-border bg-bg px-3 py-3">
          <button
            type="button"
            onClick={() => setMobileSearchOpen(false)}
            aria-label="Kembali"
            className="flex h-11 w-9 shrink-0 items-center justify-center text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          >
            <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          <form onSubmit={handleSearch} className="relative min-w-0 flex-1">
            <div className="flex h-14 items-center rounded-2xl border-2 border-[#f5c518] bg-surface2 px-3 shadow-[0_0_0_4px_rgba(245,197,24,0.16)]">
              <svg className="h-7 w-7 shrink-0 text-[#f5c518]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                autoFocus
                placeholder="Cari judul manga..."
                value={searchQuery}
                onChange={(e) => {
                  const value = e.target.value;
                  setSearchQuery(value);
                  if (value.trim().length < 3) {
                    setSearchResults([]);
                    setSearchLoading(false);
                  }
                }}
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={searchQuery.trim().length >= 3}
                aria-controls="mobile-search-suggestions"
                className="min-w-0 flex-1 bg-transparent px-3 py-2 text-base text-text placeholder:text-muted focus:outline-none"
              />
            </div>

            {searchQuery.trim().length >= 3 && (
              <div
                id="mobile-search-suggestions"
                role="listbox"
                className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-border bg-surface shadow-2xl"
              >
                {searchLoading ? (
                  <p className="px-4 py-3 text-xs text-muted">Mencari...</p>
                ) : searchResults.length > 0 ? (
                  searchResults.map((comic) => (
                    <Link
                      key={comic.slug}
                      href={`/comic/${comic.slug}`}
                      role="option"
                      onClick={() => {
                        setSearchResults([]);
                        setMobileSearchOpen(false);
                      }}
                      className="flex items-center gap-3 border-b border-border px-3 py-2.5 last:border-0 hover:bg-surface2"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={comic.thumbnail} alt="" className="h-10 w-7 rounded object-cover" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-text">{comic.title}</span>
                        <span className="block text-[11px] text-muted">Chapter {comic.latest_chapter}</span>
                      </span>
                    </Link>
                  ))
                ) : (
                  <p className="px-4 py-3 text-xs text-muted">Komik tidak ditemukan</p>
                )}
              </div>
            )}
          </form>

          <button
            type="button"
            onClick={() => setMobileSearchOpen(false)}
            className="shrink-0 px-1 text-sm font-medium text-[#f5c518] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          >
            Batal
          </button>
        </div>
      )}
    </header>
  );
}
