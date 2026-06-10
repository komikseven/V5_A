"use client"

import useSWR from "swr"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useEffect, useRef, useState, useCallback } from "react"
import { getChapter, getChaptersByCategory, type Chapter, proxyImage } from "@/lib/api"
import { ErrorState } from "@/components/states"
import { ChevronLeft, ChevronRight, List } from "lucide-react"

export function Reader({ id }: { id: number }) {
  const router = useRouter()
  const {
    data: chapter,
    error,
    isLoading,
    mutate,
  } = useSWR(["chapter", id], () => getChapter(id), { revalidateOnFocus: false })

  const categoryId = chapter?.categoryId ?? 0

  const { data: siblings } = useSWR(
    categoryId ? ["siblings", categoryId] : null,
    () => getChaptersByCategory(categoryId, 100),
    { revalidateOnFocus: false },
  )

  const { prev, next } = useMemo(() => {
    if (!chapter || !siblings) return { prev: null as Chapter | null, next: null as Chapter | null }
    const sorted = [...siblings].sort(
      (a, b) => (Number.parseFloat(a.chapterNumber) || 0) - (Number.parseFloat(b.chapterNumber) || 0),
    )
    const idx = sorted.findIndex((c) => c.id === chapter.id)
    return {
      prev: idx > 0 ? sorted[idx - 1] : null,
      next: idx >= 0 && idx < sorted.length - 1 ? sorted[idx + 1] : null,
    }
  }, [chapter, siblings])

  // --- floating nav visibility ---
  const [navVisible, setNavVisible] = useState(true)
  const lastScrollY = useRef(0)
  const lastTapTime = useRef(0)

  const showNav = useCallback(() => setNavVisible(true), [])
  const hideNav = useCallback(() => setNavVisible(false), [])

  useEffect(() => {
    const handleScroll = () => {
      const currentY = window.scrollY
      const delta = currentY - lastScrollY.current
      if (delta < -10) showNav()
      else if (delta > 10 && currentY > 80) hideNav()
      lastScrollY.current = currentY
    }

    const handleDoubleTap = (e: TouchEvent) => {
      const now = Date.now()
      if (now - lastTapTime.current < 300) {
        showNav()
        e.preventDefault()
      }
      lastTapTime.current = now
    }

    window.addEventListener("scroll", handleScroll, { passive: true })
    document.addEventListener("touchend", handleDoubleTap, { passive: false })
    return () => {
      window.removeEventListener("scroll", handleScroll)
      document.removeEventListener("touchend", handleDoubleTap)
    }
  }, [showNav, hideNav])

  if (isLoading) {
    return (
      <div className="space-y-2 pt-4">
        <div className="mx-auto h-6 w-2/3 animate-pulse rounded bg-muted" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="mx-auto aspect-[3/4] w-full max-w-3xl animate-pulse rounded bg-muted" />
        ))}
      </div>
    )
  }

  if (error || !chapter) {
    return <ErrorState message={error ? (error as Error).message : "Chapter tidak ditemukan"} onRetry={() => mutate()} />
  }

  const title = chapter.seriesTitle || chapter.title

  return (
    <div className="relative">
      {/* ── Strip judul — ATAS, overlay di atas gambar pertama ── */}
      <div
        className={`fixed inset-x-0 top-0 z-50 transition-transform duration-300 ease-in-out ${
          navVisible ? "translate-y-0" : "-translate-y-full"
        }`}
      >
        <div className="bg-black/70 backdrop-blur-sm px-4 py-2.5 text-center">
          <Link
            href={`/series/${chapter.categoryId}`}
            className="text-[13px] font-bold text-white hover:underline"
          >
            {title}
          </Link>
          <p className="text-[11px] text-white/60 mt-0.5">Chapter {chapter.chapterNumber || "?"}</p>
        </div>
      </div>

      {/* Konten komik */}
      <div className="bg-background">
        <div className="mx-auto flex max-w-3xl flex-col">
          {chapter.images.length === 0 ? (
            <p className="p-10 text-center text-sm text-muted-foreground">Tidak ada gambar pada chapter ini.</p>
          ) : (
            chapter.images.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={i}
                src={proxyImage(src) || "/placeholder.svg"}
                alt={`${title} - halaman ${i + 1}`}
                loading="lazy"
                crossOrigin="anonymous"
                className="w-full"
              />
            ))
          )}
        </div>
      </div>

      {/* Padding bawah agar konten tidak tertutup floating nav */}
      <div className="h-20" />

      {/* ── Floating nav — BAWAH ── */}
      <div
        className={`fixed inset-x-0 bottom-0 z-50 transition-transform duration-300 ease-in-out ${
          navVisible ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <div className="bg-card/95 backdrop-blur border-t border-border shadow-[0_-4px_20px_rgba(0,0,0,0.15)]">
          <div className="mx-auto flex max-w-md items-center justify-between gap-2 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            <button
              onClick={() => prev && router.push(`/baca/${prev.id}`)}
              disabled={!prev}
              className="flex items-center gap-1 rounded-md border border-border bg-background px-4 py-2.5 text-sm font-medium text-foreground transition hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </button>

            <Link
              href={`/series/${chapter.categoryId}`}
              className="flex items-center gap-1.5 rounded-md bg-secondary px-4 py-2.5 text-sm font-medium text-secondary-foreground transition hover:opacity-90"
            >
              <List className="h-4 w-4" />
              Daftar Chapter
            </Link>

            <button
              onClick={() => next && router.push(`/baca/${next.id}`)}
              disabled={!next}
              className="flex items-center gap-1 rounded-md border border-border bg-background px-4 py-2.5 text-sm font-medium text-foreground transition hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
