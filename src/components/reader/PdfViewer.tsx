"use client";

import React, { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { notifyAiHelpUsed } from "@/components/ai/AiHelpsLeft";
import {
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  FileUp,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  computeThreePageWindow,
  DEFAULT_READER_ZOOM,
} from "@/lib/reader/pdf-worker";
import {
  extractDocumentCitationIndex,
  type CitationReadyChunk,
} from "@/lib/reader/extractor";
import { parseAndIndexUploadedPdf } from "@/lib/reader/document-parser";
import { isSavedBookId } from "@/lib/reader/document-identity";
import {
  acceptSelectionText,
  resolveStudySnapshot,
  studySnapshotIsCurrent,
  type LiveStudyContext,
} from "@/lib/reader/study-context";
import {
  buildEmbeddedAyurvedaSamplePdf,
  getLocalPdfBinary,
  listLocalPdfDocuments,
  removeLocalPdfDocument,
  saveLocalPdfDocument,
  updateLocalPdfMetadata,
  type LocalPdfDocumentRecord,
} from "@/lib/reader/storage";
import {
  recommendedStudyLenses,
  type Dosha,
  type PrakritiThemePalette,
} from "@/lib/prakriti/config";
import HighlightToolbar from "@/components/reader/HighlightToolbar";
import {
  AnnotationsDrawer,
  ContentsModal,
  PageGridModal,
} from "@/components/reader/ReaderOverlays";
import type { ReaderMarginNote } from "@/lib/reader/annotations";
import { markForPassageQuote } from "@/lib/reader/highlight-anchor";
import type { ReaderTextMark } from "@/components/reader/PassageText";
import type { SelectionToolbarState } from "@/components/reader/PassageText";
import type {
  AiGatewayExecutionResult,
  InlineCitationCoordinate,
} from "@/lib/ai/gateway";
import {
  excerptForDisplay,
  identifyIncorrectAnswers,
  weakConceptsFromMisses,
} from "@/lib/ai/lens-compose";
import { savePassageEntry } from "@/lib/ai/passage-store";
import {
  persistQuizProgressNote,
  readQuizProgress,
  writeQuizProgress,
  selectionKeyFromText,
} from "@/lib/reader/quiz-progress";
import { PdfPageCanvas } from "@/components/reader/PdfPageCanvas";
import { StudyWorkspace, type ReaderStudyLens } from "@/components/reader/StudyWorkspace";
import {
  type AskBookThreadTurn,
  buildAskMyBookLensBody,
  isBlankAskQuestion,
} from "@/lib/ai/ask-my-book";
import TransformDialog from "@/components/reader/TransformDialog";
import { ReaderPhoneBar } from "@/components/reader/ReaderPhoneBar";
import { StudyScopeBar, StudySheet } from "@/components/reader/StudyScope";
import { ShareToBook, SharedNotesBanner, SharedNotesPanel, useSharedNotes } from "@/components/shared-notes/SharedNotes";
import { isSharedKind, notesCovering } from "@/lib/shared-notes/types";
import { bookScope, chapterScope, pageScope, type StudyScope } from "@/lib/reader/study-scope";
import { buildBookPath } from "@/lib/path/book-path";
import { SprintDock } from "@/components/sprint/SprintDock";
import {
  activeSession,
  attachSprintMaterial,
  readSprintStore,
  resolveSprintPassage,
  upsertSprintSession,
} from "@/lib/sprint";
import {
  clampFitZoom,
  DEFAULT_FIT_MODE,
  FIT_PAGE_PADDING,
  FIT_WIDTH_PADDING,
  nextPinchZoom,
  readLastReaderDocumentId,
  readPersistedReaderView,
  restoredReaderFit,
  resolveReaderScale,
  scrollForFocalZoom,
  visibleViewerBox,
  writePersistedReaderView,
  type PageGeometry,
  type ReaderFitMode,
} from "@/lib/reader/fit";
import {
  listBookmarks,
  toggleBookmark,
  type ReaderBookmark,
} from "@/lib/reader/bookmarks";
import { hydrateReaderAccountCopy, pushReaderAccountCopy } from "@/lib/reader/sync-client";
import { ANONYMOUS_READER_SCOPE } from "@/lib/reader/local-scope";
import {
  readMarginNotes,
  readTextMarks,
  writeMarginNotes,
  writeTextMarks,
} from "@/lib/reader/marks";
import { ensureAccountVault, isAccountVaultUnlocked, lockAccountVault } from "@/lib/privacy/account-vault";
import { fetchSignedInUser } from "@/lib/supabase/session";
import {
  SAMPLE_CHAPTER_FILE,
  SAMPLE_CHAPTER_TITLE,
  buildRectangleAreaSamplePdf,
  buildSampleTextbookChapterPdf,
} from "@/lib/reader/sample-chapter";

function indexPlainPages(
  documentId: string,
  lines: string[]
): {
  pageCount: number;
  chapters: Array<{ title: string; pageNumber: number }>;
  chunks: CitationReadyChunk[];
} {
  const pages = lines.map((raw, index) => {
    const [heading, body] = raw.split("|").map((part) => part.trim());
    return {
      pageNumber: index + 1,
      items: [
        {
          str: heading || `Page ${index + 1}`,
          transform: [16, 0, 0, 16, 48, 710],
          width: 420,
          height: 16,
        },
        {
          str: body || "Study text",
          transform: [12, 0, 0, 12, 48, 660],
          width: 480,
          height: 12,
        },
      ],
    };
  });
  const indexed = extractDocumentCitationIndex({ documentId, pages });
  return {
    pageCount: pages.length,
    chapters: indexed.chapters,
    chunks: indexed.chunks,
  };
}

export interface PdfViewerProps {
  theme?: PrakritiThemePalette;
  initialActivePage?: number;
  promptUpload?: boolean;
  initialLens?: string | null;
  sprintId?: string | null;
  /** Open this saved book (from a chapter link: /reader?doc=ID&page=N). */
  openDocumentId?: string | null;
  openAtPage?: number | null;
}

const DEFAULT_THEME: PrakritiThemePalette = {
  cssVariable: "--theme-vata",
  name: "Warm Parchment",
  backgroundHex: "#FBF5E8",
  surfaceHex: "#F3E8D2",
  textPrimaryHex: "#2C221E",
  textSecondaryHex: "#645147",
  accentHex: "#C86428",
  borderHex: "#E2D2B5",
  canvasGradientCss:
    "radial-gradient(circle at top left, #FFFDF8 0%, #FBF5E8 55%, #F3E8D2 100%)",
};

export default function PdfViewer({
  theme = DEFAULT_THEME,
  initialActivePage = 1,
  promptUpload = false,
  initialLens = null,
  sprintId = null,
  openDocumentId = null,
  openAtPage = null,
}: PdfViewerProps) {
  const [documents, setDocuments] = useState<LocalPdfDocumentRecord[]>([]);
  const [activeDoc, setActiveDoc] = useState<LocalPdfDocumentRecord | null>(null);
  const [activePdfBytes, setActivePdfBytes] = useState<Uint8Array | null>(null);
  const [activePage, setActivePage] = useState<number>(initialActivePage);
  const [fitMode, setFitMode] = useState<ReaderFitMode>(DEFAULT_FIT_MODE);
  const [customZoom, setCustomZoom] = useState<number>(DEFAULT_READER_ZOOM);
  const [readerUserId, setReaderUserId] = useState<string | null>(null);
  const [scopeReady, setScopeReady] = useState(false);
  const [pageGeometry, setPageGeometry] = useState<PageGeometry | null>(null);
  const [viewportBox, setViewportBox] = useState({ width: 0, height: 0 });
  const [selectedChunk, setSelectedChunk] = useState<CitationReadyChunk | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [uploadToken, setUploadToken] = useState(0);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [activeLens, setActiveLens] = useState<ReaderStudyLens | null>(null);
  const [askDraft, setAskDraft] = useState("");
  const [askTurns, setAskTurns] = useState<AskBookThreadTurn[]>([]);
  const [askEmptyHint, setAskEmptyHint] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiGatewayExecutionResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [notebookStatus, setNotebookStatus] = useState<string | null>(null);
  const [selectedMcqOptions, setSelectedMcqOptions] = useState<Record<number, number>>({});
  const [lensText, setLensText] = useState<string | null>(null);
  const [studySource, setStudySource] = useState<string | null>(null);
  const [selectionUi, setSelectionUi] = useState<SelectionToolbarState | null>(null);
  const [textMarks, setTextMarks] = useState<ReaderTextMark[]>([]);
  const [marginNotes, setMarginNotes] = useState<ReaderMarginNote[]>([]);
  const [marksReady, setMarksReady] = useState(false);
  const [contentsOpen, setContentsOpen] = useState(false);
  const [gridOpen, setGridOpen] = useState(false);
  const [annotationsOpen, setAnnotationsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [transformOpen, setTransformOpen] = useState(false);
  const [studyScope, setStudyScope] = useState<StudyScope | null>(null);
  // Phones: the bars slide away while reading down the page and come back on scrolling up (9 Dec 2026).
  const [phoneBarsHidden, setPhoneBarsHidden] = useState(false);
  // Pages and label of the last thing studied, for "Share with students who have this book".
  const [shareScope, setShareScope] = useState<{ label: string; from: number; to: number } | null>(null);
  const [sharedPanel, setSharedPanel] = useState<{ open: boolean; noteId: string | null; upload?: boolean }>({ open: false, noteId: null });
  const sharedNotes = useSharedNotes(activeDoc?.fileHash ?? null);
  const [bookmarks, setBookmarks] = useState<ReaderBookmark[]>([]);

  const pinchScrollRef = useRef<{ left: number; top: number } | null>(null);
  const pageGeometriesRef = useRef<Map<number, PageGeometry>>(new Map());
  const activePageRef = useRef(initialActivePage);
  const anchorFitRef = useRef<"page" | "width">(
    DEFAULT_FIT_MODE === "page" ? "page" : "width"
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pickedDocIdRef = useRef<string | null>(null);
  const uploadLockRef = useRef(false);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const workspaceRootRef = useRef<HTMLDivElement | null>(null);
  const readingContextRef = useRef<{
    page: number;
    fitMode: ReaderFitMode;
    customZoom: number;
    chunk: CitationReadyChunk | null;
    text: string | null;
    scrollTop: number;
  } | null>(null);
  const lensRequestIdRef = useRef(0);
  const lensAbortRef = useRef<AbortController | null>(null);
  const studyLiveRef = useRef<LiveStudyContext>({
    documentId: "",
    pageNumber: 0,
    lens: "",
    selectedText: "",
  });
  const askLastQuestionRef = useRef("");
  const autoQuizFiredRef = useRef(false);

  const zoomScale = resolveReaderScale({
    fitMode,
    customScale: customZoom,
    page: pageGeometry,
    viewport: viewportBox,
  });
  const zoomScaleRef = useRef(zoomScale);
  zoomScaleRef.current = zoomScale;
  activePageRef.current = activePage;

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobile(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const measure = () => {
      const rect = host.getBoundingClientRect();
      const visual = window.visualViewport;
      const frame = visual
        ? {
            left: visual.offsetLeft,
            top: visual.offsetTop,
            width: visual.width,
            height: visual.height,
          }
        : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
      const visible = visibleViewerBox(rect, frame);
      const next = {
        width: Math.min(visible.width, host.clientWidth || visible.width),
        height: Math.min(visible.height, host.clientHeight || visible.height),
      };
      setViewportBox((current) =>
        Math.abs(current.width - next.width) < 0.5 && Math.abs(current.height - next.height) < 0.5
          ? current
          : next
      );
    };

    // Smooth zoom: while fingers move (or the trackpad scrolls with Ctrl), only the page
    // picture is scaled on screen. The sharp page is drawn once, when the gesture ends.
    const gesture = {
      active: false,
      startDistance: 0,
      startZoom: zoomScaleRef.current,
      zoom: zoomScaleRef.current,
      focalX: 0,
      focalY: 0,
      startPointerX: 0,
      startPointerY: 0,
      pointerX: 0,
      pointerY: 0,
    };
    let wheelTimer: number | null = null;

    const stage = () => host.querySelector<HTMLElement>('[data-testid="pdf-page-stage"]');

    const begin = (pointerX: number, pointerY: number) => {
      gesture.active = true;
      gesture.startZoom = zoomScaleRef.current;
      gesture.zoom = gesture.startZoom;
      gesture.focalX = host.scrollLeft + pointerX;
      gesture.focalY = host.scrollTop + pointerY;
      gesture.startPointerX = gesture.pointerX = pointerX;
      gesture.startPointerY = gesture.pointerY = pointerY;
      const el = stage();
      if (el) {
        el.style.transformOrigin = `${gesture.focalX}px ${gesture.focalY}px`;
        el.style.willChange = "transform";
      }
    };

    const preview = (nextZoom: number, pointerX: number, pointerY: number) => {
      gesture.zoom = clampFitZoom(nextZoom);
      gesture.pointerX = pointerX;
      gesture.pointerY = pointerY;
      const el = stage();
      if (!el) return;
      const scale = gesture.zoom / gesture.startZoom;
      const dx = pointerX - gesture.startPointerX;
      const dy = pointerY - gesture.startPointerY;
      el.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`;
    };

    const commit = () => {
      if (!gesture.active) return;
      gesture.active = false;
      const next = gesture.zoom;
      if (Math.abs(next - zoomScaleRef.current) < 0.001) {
        const el = stage();
        if (el) {
          el.style.transform = "";
          el.style.willChange = "";
        }
        return;
      }
      pinchScrollRef.current = scrollForFocalZoom({
        focalContentX: gesture.focalX,
        focalContentY: gesture.focalY,
        startZoom: gesture.startZoom,
        nextZoom: next,
        pointerX: gesture.pointerX,
        pointerY: gesture.pointerY,
      });
      setFitMode("custom");
      setCustomZoom(next);
    };

    const touchPoint = (event: TouchEvent) => {
      const rect = host.getBoundingClientRect();
      return {
        x: (event.touches[0].clientX + event.touches[1].clientX) / 2 - rect.left,
        y: (event.touches[0].clientY + event.touches[1].clientY) / 2 - rect.top,
        distance: Math.hypot(
          event.touches[0].clientX - event.touches[1].clientX,
          event.touches[0].clientY - event.touches[1].clientY
        ),
      };
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 2) return;
      const point = touchPoint(event);
      gesture.startDistance = point.distance;
      begin(point.x, point.y);
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!gesture.active || event.touches.length !== 2 || gesture.startDistance <= 0) return;
      event.preventDefault();
      const point = touchPoint(event);
      preview(nextPinchZoom(gesture.startZoom, gesture.startDistance, point.distance), point.x, point.y);
    };

    const onTouchEnd = (event: TouchEvent) => {
      if (event.touches.length < 2) commit();
    };

    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      const rect = host.getBoundingClientRect();
      const pointerX = event.clientX - rect.left;
      const pointerY = event.clientY - rect.top;
      if (!gesture.active) begin(pointerX, pointerY);
      preview(gesture.zoom * Math.exp(-event.deltaY * 0.002), gesture.startPointerX, gesture.startPointerY);
      if (wheelTimer !== null) window.clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(() => {
        wheelTimer = null;
        commit();
      }, 160);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    window.visualViewport?.addEventListener("resize", measure);
    window.addEventListener("resize", measure);
    window.addEventListener("orientationchange", measure);
    host.addEventListener("touchstart", onTouchStart, { passive: true });
    host.addEventListener("touchmove", onTouchMove, { passive: false });
    host.addEventListener("touchend", onTouchEnd);
    host.addEventListener("touchcancel", onTouchEnd);
    host.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      observer.disconnect();
      window.visualViewport?.removeEventListener("resize", measure);
      window.removeEventListener("resize", measure);
      window.removeEventListener("orientationchange", measure);
      host.removeEventListener("touchstart", onTouchStart);
      host.removeEventListener("touchmove", onTouchMove);
      host.removeEventListener("touchend", onTouchEnd);
      host.removeEventListener("touchcancel", onTouchEnd);
      host.removeEventListener("wheel", onWheel);
      if (wheelTimer !== null) window.clearTimeout(wheelTimer);
    };
  }, [workspaceOpen, contentsOpen, gridOpen, annotationsOpen, transformOpen]);

  useLayoutEffect(() => {
    const host = canvasHostRef.current;
    // The new size is laid out now: drop the on-screen preview scale in the same frame.
    const stageEl = host?.querySelector<HTMLElement>('[data-testid="pdf-page-stage"]');
    if (stageEl && stageEl.style.transform) {
      stageEl.style.transform = "";
      stageEl.style.willChange = "";
    }
    const pending = pinchScrollRef.current;
    if (!host || !pending) return;
    host.scrollLeft = Math.max(0, pending.left);
    host.scrollTop = Math.max(0, pending.top);
    pinchScrollRef.current = null;
  }, [zoomScale]);

  useEffect(() => {
    let active = true;
    void fetchSignedInUser()
      .then(async (user) => {
        if (!active) return;
        if (user?.userId) await ensureAccountVault();
        else await lockAccountVault();
        if (!active) return;
        setReaderUserId(user?.userId ?? ANONYMOUS_READER_SCOPE);
      })
      .catch(() => {
        if (active) setReaderUserId(ANONYMOUS_READER_SCOPE);
      })
      .finally(() => {
        if (active) setScopeReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!scopeReady) return;
    const timer = window.setTimeout(() => {
      try {
        setTextMarks(readTextMarks(readerUserId));
        setMarginNotes(readMarginNotes(readerUserId));
      } catch {
        // Ignore corrupt mark storage
      } finally {
        setMarksReady(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [readerUserId, scopeReady]);

  useEffect(() => {
    if (!scopeReady) return;
    const timer = window.setTimeout(() => {
      void hydrateReaderAccountCopy(readerUserId).then((result) => {
        if (activeDoc) {
          setBookmarks(
            result.bookmarks.filter((item) => item.documentId === activeDoc.id)
          );
        }
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activeDoc, readerUserId, scopeReady]);

  useEffect(() => {
    if (!scopeReady || !activeDoc) {
      setBookmarks([]);
      return;
    }
    setBookmarks(listBookmarks(activeDoc.id, readerUserId));
  }, [activeDoc, readerUserId, scopeReady]);

  useEffect(() => {
    if (!marksReady || !scopeReady) return;
    writeTextMarks(textMarks, readerUserId);
    writeMarginNotes(marginNotes, readerUserId);
  }, [textMarks, marginNotes, marksReady, readerUserId, scopeReady]);

  useEffect(() => {
    if (!promptUpload) return;
    const frame = window.requestAnimationFrame(() => {
      fileInputRef.current?.click();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [promptUpload]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const handlePageGeometry = useCallback((pageNumber: number, geometry: PageGeometry) => {
    pageGeometriesRef.current.set(pageNumber, geometry);
    if (pageNumber !== activePageRef.current) return;
    setPageGeometry((current) => {
      if (
        current &&
        Math.abs(current.width - geometry.width) < 1 &&
        Math.abs(current.height - geometry.height) < 1
      ) {
        return current;
      }
      return geometry;
    });
  }, []);

  useEffect(() => {
    const known = pageGeometriesRef.current.get(activePage);
    if (known) setPageGeometry(known);
  }, [activePage]);

  const resetPan = useCallback(() => {
    const host = canvasHostRef.current;
    pinchScrollRef.current = null;
    host?.scrollTo({ left: 0, top: 0 });
  }, []);

  const chooseFit = useCallback(
    (mode: "page" | "width") => {
      anchorFitRef.current = mode;
      setFitMode(mode);
      resetPan();
    },
    [resetPan]
  );

  useEffect(() => {
    if (fitMode === "page" || fitMode === "width") {
      anchorFitRef.current = fitMode;
      resetPan();
    }
  }, [fitMode, zoomScale, activePage, activeDoc?.id, resetPan]);

  const handleAddMark = (mark: Omit<ReaderTextMark, "id">) => {
    setTextMarks((current) => [
      ...current,
      { ...mark, id: `mark-${Date.now()}-${current.length}` },
    ]);
  };

  const handleAddMarginNote = (
    quote: string,
    body: string,
    chunk: CitationReadyChunk
  ) => {
    setMarginNotes((current) => [
      ...current,
      {
        id: `note-${Date.now()}-${current.length}`,
        documentId: activeDoc?.id ?? chunk.document_id,
        pageNumber: chunk.page_number,
        sectionHeading: chunk.section_heading,
        quote,
        body,
        createdAt: new Date().toISOString(),
      },
    ]);
  };

  // True until the saved books have been looked up (a few seconds after a reload).
  const [libraryOpening, setLibraryOpening] = useState(true);

  useEffect(() => {
    if (!scopeReady) return;
    let active = true;
    async function bootstrapLocalLibrary() {
      const staleMarkers = ["IndexedDB Study Buffer", "ORYZEN Learn sample chapter"];
      const builtInFiles = new Set([
        "energy-constitution-sample.pdf",
        "newton-first-law.pdf",
        "marketing-blueprint.pdf",
        "mathematics-rectangle-area.pdf",
        "science-work-energy-chapter.pdf",
      ]);
      const stored = await listLocalPdfDocuments();
      for (const doc of stored) {
        if (!builtInFiles.has(doc.fileName)) continue;
        const bytes = await getLocalPdfBinary(doc.id);
        const text = bytes ? new TextDecoder().decode(bytes) : "";
        if (staleMarkers.some((marker) => text.includes(marker))) {
          await removeLocalPdfDocument(doc.id);
        }
      }
      const existing = await listLocalPdfDocuments();
      const titles = new Set(existing.map((doc) => doc.title.toLowerCase()));

      const newtonLines = [
        "NEWTON'S FIRST LAW | An object keeps a constant velocity unless a net force acts on it. That is Newton's first law, and it is the reason a free-body diagram starts by asking what is actually pushing or pulling.",
        "FORCE AND MASS | A net force changes velocity. Mass resists that change. This is the second law in everyday language.",
        "ACTION AND REACTION | Forces come in pairs. If you push a wall, the wall pushes back with equal size and opposite direction.",
      ];
      const marketingLines = [
        "CAMPAIGN BLUEPRINT | A landing page should lead with one customer outcome, then show proof, then one clear call to action.",
        "PROOF BEFORE THE ASK | Testimonials, a short metric, or a worked example should sit between the promise and the button.",
        "ONE ASK | Do not split attention across three offers. The selected idea is one outcome, then proof, then one ask.",
      ];

      if (!titles.has("energy & constitution study companion") && existing.length === 0) {
        const sampleBytes = buildEmbeddedAyurvedaSamplePdf();
        const indexed = indexPlainPages("energy-constitution-companion", [
          "CHAPTER 1: ENERGY AND CONSTITUTION | Vata, Pitta, and Kapha are three study energies. Balance supports clear grasping (Dhee), steady focus (Dhriti), and reliable recall (Smriti) in any subject.",
          "CHAPTER 2: SCREEN ENDURANCE | Alochaka Pitta governs visual endurance. Anti-glare surfaces and short gaze breaks protect clarity during long reading in any faculty.",
          "CHAPTER 3: PRAKRITI ADAPTIVE STUDY | Vata grasps rapidly via analogies; Pitta analyzes via comparison tables; Kapha retains via worked examples.",
        ]);
        await saveLocalPdfDocument({
          title: "Energy & Constitution Study Companion",
          fileName: "energy-constitution-sample.pdf",
          pdfBytes: sampleBytes,
          pageCount: indexed.pageCount,
          chapters: indexed.chapters,
          chunks: indexed.chunks,
        });
      }

      if (![...titles].some((title) => title.includes("newton"))) {
        const newtonBytes = buildEmbeddedAyurvedaSamplePdf(newtonLines);
        const indexed = indexPlainPages("newton-first-law", newtonLines);
        await saveLocalPdfDocument({
          title: "Newton's First Law",
          fileName: "newton-first-law.pdf",
          pdfBytes: newtonBytes,
          pageCount: indexed.pageCount,
          chapters: indexed.chapters,
          chunks: indexed.chunks,
        });
      }

      if (![...titles].some((title) => /campaign|marketing|blueprint/.test(title))) {
        const marketingBytes = buildEmbeddedAyurvedaSamplePdf(marketingLines);
        const indexed = indexPlainPages("campaign-blueprint", marketingLines);
        await saveLocalPdfDocument({
          title: "Campaign Blueprint",
          fileName: "marketing-blueprint.pdf",
          pdfBytes: marketingBytes,
          pageCount: indexed.pageCount,
          chapters: indexed.chapters,
          chunks: indexed.chunks,
        });
      }

      const mathLines = [
        "AREA OF A RECTANGLE | The area of a rectangle is length times width. If the length is 8 cm and the width is 5 cm, the area is 40 square centimetres.",
        "UNITS | Keep the units with the number. 40 square centimetres is not the same as 40 centimetres.",
        "CHECK | Cover the formula and say it: area equals length times width.",
      ];
      if (![...titles].some((title) => title.includes("rectangle") || title.includes("area"))) {
        const mathBytes = buildRectangleAreaSamplePdf();
        const indexed = indexPlainPages("area-of-a-rectangle", mathLines);
        await saveLocalPdfDocument({
          title: "Area of a Rectangle",
          fileName: "mathematics-rectangle-area.pdf",
          pdfBytes: mathBytes,
          pageCount: indexed.pageCount,
          chapters: indexed.chapters,
          chunks: indexed.chunks,
        });
      }

      if (![...titles].some((title) => title.includes("work and energy") || title.includes("sample chapter"))) {
        const chapterBytes = buildSampleTextbookChapterPdf();
        const chapterLines = [
          "CHAPTER 6 WORK AND ENERGY | In physics, work is done only when a force moves an object along a path. The formula is W = F x d. Worked example: 10 N through 3 m is 30 J.",
          "6.2 DIRECTION OF THE FORCE | Only the part of the force along the displacement counts as work.",
          "6.3 KINETIC ENERGY | Kinetic energy is the energy of motion. KE = (1/2) m v^2.",
          "6.4 POTENTIAL ENERGY | Gravitational potential energy is PE = m g h.",
          "6.5 POWER | Power is how quickly work is done. P = W / t.",
          "6.6 CHAPTER REVIEW | Hold W = F x d, KE = (1/2) m v^2, PE = m g h, and P = W / t.",
        ];
        const indexed = indexPlainPages("work-and-energy-chapter", chapterLines);
        await saveLocalPdfDocument({
          title: SAMPLE_CHAPTER_TITLE,
          fileName: SAMPLE_CHAPTER_FILE,
          pdfBytes: chapterBytes,
          pageCount: Math.max(indexed.pageCount, 6),
          chapters: indexed.chapters,
          chunks: indexed.chunks,
        });
      }

      const allDocs = await listLocalPdfDocuments();
      if (!active || allDocs.length === 0) return;
      setDocuments(allDocs);
      const lastId = pickedDocIdRef.current ?? openDocumentId ?? readLastReaderDocumentId(readerUserId);
      let chosen =
        (lastId ? allDocs.find((doc) => doc.id === lastId) : undefined) ??
        allDocs[0];
      let bytes = await getLocalPdfBinary(chosen.id);
      if (!bytes) {
        for (const doc of allDocs.slice(1)) {
          const nextBytes = await getLocalPdfBinary(doc.id);
          if (nextBytes) {
            chosen = doc;
            bytes = nextBytes;
            break;
          }
        }
      }
      const persisted = readPersistedReaderView(chosen.id, readerUserId);
      if (!active) return;
      if (pickedDocIdRef.current && pickedDocIdRef.current !== chosen.id) return;
      pickedDocIdRef.current = chosen.id;
      setActiveDoc(chosen);
      const linkedPage =
        openDocumentId === chosen.id && openAtPage && openAtPage > 0
          ? Math.min(Math.max(1, Math.floor(openAtPage)), Math.max(1, chosen.pageCount || openAtPage))
          : null;
      setActivePage(linkedPage ?? (persisted?.page || 1));
      const restored = restoredReaderFit(persisted, window.innerWidth);
      setFitMode(restored.fitMode);
      if (restored.zoom != null) setCustomZoom(restored.zoom);
      if (bytes && active) setActivePdfBytes(bytes);
    }
    void bootstrapLocalLibrary()
      .catch((error) => {
        if (active) {
          setUploadStatus(
            error instanceof Error
              ? error.message
              : "The local library could not be opened."
          );
        }
      })
      .finally(() => {
        if (active) setLibraryOpening(false);
      });
    return () => {
      active = false;
    };
  }, [readerUserId, scopeReady, openDocumentId, openAtPage]);

  const totalPages = activeDoc?.pageCount ?? 1;
  const documentReady = Boolean(activePdfBytes);
  const ramWindowPages = useMemo(
    () => computeThreePageWindow(activePage, totalPages),
    [activePage, totalPages]
  );
  const visibleMarks = useMemo(() => {
    if (!activeDoc) return [];
    const ids = new Set(activeDoc.chunks.map((chunk) => chunk.chunk_id));
    return textMarks.filter((mark) => ids.has(mark.chunkId));
  }, [activeDoc, textMarks]);

  useEffect(() => {
    if (!activeDoc) return;
    writePersistedReaderView(
      activeDoc.id,
      {
        page: activePage,
        zoom: customZoom,
        fitMode,
        progress: totalPages > 0 ? activePage / totalPages : 0,
      },
      readerUserId
    );
  }, [activeDoc, activePage, customZoom, fitMode, totalPages, readerUserId]);

  const dropInFlightStudy = (next?: Partial<LiveStudyContext>) => {
    lensAbortRef.current?.abort();
    lensAbortRef.current = null;
    lensRequestIdRef.current += 1;
    studyLiveRef.current = {
      documentId: next?.documentId ?? studyLiveRef.current.documentId,
      pageNumber: next?.pageNumber ?? studyLiveRef.current.pageNumber,
      lens: "",
      selectedText: "",
    };
    setSelectedChunk(null);
    setLensText(null);
    setStudySource(null);
    setSelectionUi(null);
    setAiResult(null);
    setAiError(null);
    setAiLoading(false);
    setAskTurns([]);
    setAskDraft("");
    setAskEmptyHint(null);
    setWorkspaceOpen(false);
    setActiveLens(null);
    setTransformOpen(false);
    setNotebookStatus(null);
    setSelectedMcqOptions({});
  };

  const handleGoToPage = async (nextPage: number) => {
    const clamped = Math.min(Math.max(1, nextPage), totalPages);
    if (clamped === activePage) return;
    dropInFlightStudy({ pageNumber: clamped });
    setActivePage(clamped);
    if (activeDoc) {
      await updateLocalPdfMetadata(activeDoc.id, { lastReadPage: clamped });
    }
  };

  const switchDocument = async (next: LocalPdfDocumentRecord) => {
    const persisted = readPersistedReaderView(next.id, readerUserId);
    const page = persisted?.page || 1;
    pickedDocIdRef.current = next.id;
    dropInFlightStudy({ documentId: next.id, pageNumber: page });
    setActivePdfBytes(null);
    setActiveDoc(next);
    setActivePage(page);
    const restored = restoredReaderFit(persisted, window.innerWidth);
    setFitMode(restored.fitMode);
    if (restored.zoom != null) setCustomZoom(restored.zoom);
    const bytes = await getLocalPdfBinary(next.id);
    if (pickedDocIdRef.current !== next.id) return;
    if (bytes) setActivePdfBytes(bytes);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || uploadLockRef.current) return;
    uploadLockRef.current = true;
    setUploadStatus("Opening your document…");
    try {
      if (!isAccountVaultUnlocked()) {
        const user = await fetchSignedInUser();
        if (user?.userId) await ensureAccountVault();
      }
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const title = file.name.replace(/\.pdf$/i, "");
      const indexed = await parseAndIndexUploadedPdf({
        bytes,
        documentId: title,
      });
      const result = await saveLocalPdfDocument({
        title,
        fileName: file.name,
        pdfBytes: bytes,
        pageCount: indexed.pageCount,
        chapters: indexed.chapters,
        chunks: indexed.chunks,
      });
      const refreshed = await listLocalPdfDocuments();
      setDocuments(refreshed);
      pickedDocIdRef.current = result.document.id;
      dropInFlightStudy({ documentId: result.document.id, pageNumber: 1 });
      setActiveDoc(result.document);
      setActivePdfBytes(bytes);
      setActivePage(1);
      setFitMode(DEFAULT_FIT_MODE);
      if (indexed.parseError) {
        setUploadStatus(indexed.parseError);
      } else {
        setUploadStatus(
          result.isDuplicate
            ? "This document is already in your library."
            : `“${result.document.title}” is ready to read.`
        );
      }
      setUploadToken((count) => count + 1);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      setUploadStatus(
        /sign in is required/i.test(message)
          ? "Sign in to keep this book on this device, then try again."
          : "We couldn't upload this file. Please check the format and try again."
      );
      setUploadToken((count) => count + 1);
    } finally {
      uploadLockRef.current = false;
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const uploadHandlerRef = useRef(handleFileUpload);
  uploadHandlerRef.current = handleFileUpload;
  const bindFileInput = useCallback((node: HTMLInputElement | null) => {
    fileInputRef.current = node;
    if (!node || node.dataset.uploadBound === "1") return;
    node.dataset.uploadBound = "1";
    node.addEventListener("change", () => {
      void uploadHandlerRef.current({ target: node } as React.ChangeEvent<HTMLInputElement>);
    });
  }, []);

  const resolvedPrakritiDosha: Dosha =
    theme.cssVariable === "--theme-pitta"
      ? "Pitta"
      : theme.cssVariable === "--theme-kapha"
        ? "Kapha"
        : "Vata";

  const persistSavedPassage = async (
    doc: LocalPdfDocumentRecord,
    chunk: CitationReadyChunk,
    selected: string,
    markdown: string,
    citations: InlineCitationCoordinate[]
  ) => {
    savePassageEntry({
      documentId: doc.id,
      documentTitle: doc.title,
      pageNumber: chunk.page_number,
      sectionHeading: chunk.section_heading,
      boundingBox: chunk.bounding_box,
      highlightedText: selected,
      aiSynthesisMarkdown: markdown,
      citations,
    }, readerUserId);
    const noteTitle = `${doc.title} · p.${chunk.page_number}`;
    const noteBody = [
      chunk.section_heading,
      "",
      excerptForDisplay(selected, 280),
      "",
      markdown,
    ].join("\n");
    const response = await fetch("/api/notes", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_passage",
        subjectTitle: doc.title,
        title: noteTitle,
        noteBody,
      }),
    });
    if (response.ok) {
      setNotebookStatus("Saved to My Notes. Open My Notes to see it after refresh.");
      return;
    }
    if (response.status === 401) {
      setNotebookStatus("Saved on this device. Sign in to keep it in My Notes.");
      return;
    }
    const json = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(json?.error ?? "My Notes could not save this passage.");
  };

  const saveGeneratedOutput = async () => {
    if (!activeDoc || !selectedChunk || !aiResult) return;
    const selected = (studySource ?? lensText ?? "").trim();
    if (!selected) {
      setAiError("Select text first.");
      return;
    }
    const markdown = aiResult.payload.markdown_body?.trim();
    if (!markdown) {
      setAiError("There is no illustration or story to save yet.");
      return;
    }
    try {
      await persistSavedPassage(
        activeDoc,
        selectedChunk,
        selected,
        markdown,
        aiResult.payload.citations ?? []
      );
    } catch (error) {
      setNotebookStatus(null);
      setAiError(error instanceof Error ? error.message : "This response could not be saved.");
    }
  };

  const snapshotReading = () => {
    readingContextRef.current = {
      page: activePage,
      fitMode,
      customZoom,
      chunk: selectedChunk,
      text: lensText,
      scrollTop: canvasHostRef.current?.scrollTop ?? 0,
    };
  };

  const restoreReading = () => {
    const snap = readingContextRef.current;
    if (!snap) return;
    setActivePage(snap.page);
    setFitMode(snap.fitMode);
    setCustomZoom(snap.customZoom);
    setSelectedChunk(snap.chunk);
    setLensText(snap.text);
    window.requestAnimationFrame(() => {
      if (canvasHostRef.current) canvasHostRef.current.scrollTop = snap.scrollTop;
    });
  };

  const resolveOpenPassage = (
    lens: string,
    chunk: CitationReadyChunk | null | undefined = selectedChunk,
    selectedOverride?: string | null
  ) => {
    if (!activeDoc) return null;
    const pageNumber =
      chunk &&
      activeDoc.chunks.some((item) => item.chunk_id === chunk.chunk_id) &&
      (chunk.document_id === activeDoc.id || !isSavedBookId(chunk.document_id))
        ? chunk.page_number
        : activePage;
    const resolved = resolveStudySnapshot({
      documentId: activeDoc.id,
      documentHash: activeDoc.fileHash,
      pageNumber,
      chunks: activeDoc.chunks,
      chunk: chunk ?? null,
      overrideText: selectedOverride,
      lens,
      exactSelection: Boolean(selectedOverride?.trim()),
    });
    if (!resolved.ok) return null;
    const matched =
      activeDoc.chunks.find((item) => item.chunk_id === resolved.snapshot.chunkId) ?? null;
    if (!matched) return null;
    return { snapshot: resolved.snapshot, chunk: matched };
  };

  const publishStudyLive = (snapshot: {
    documentId: string;
    pageNumber: number;
    lens: string;
    selectedText: string;
  }) => {
    studyLiveRef.current = {
      documentId: snapshot.documentId,
      pageNumber: snapshot.pageNumber,
      lens: snapshot.lens,
      selectedText: snapshot.selectedText,
    };
  };

  const resolveAskPassage = (chunk = selectedChunk, selectedOverride?: string) => {
    const bound = resolveOpenPassage("ask_my_book", chunk, selectedOverride ?? lensText);
    if (!bound) return { chunk: null, text: "" };
    return { chunk: bound.chunk, text: bound.snapshot.selectedText, snapshot: bound.snapshot };
  };

  const openAskMyBook = (chunk = selectedChunk, selectedOverride?: string) => {
    if (!activeDoc) {
      setAiError("Open a PDF before asking about it.");
      setWorkspaceOpen(true);
      setActiveLens("ask_my_book");
      return;
    }
    snapshotReading();
    const resolved = resolveAskPassage(chunk, selectedOverride);
    if (resolved.chunk) setSelectedChunk(resolved.chunk);
    if (resolved.text) {
      setLensText(resolved.text);
      setStudySource(resolved.text);
    }
    setActiveLens("ask_my_book");
    setAiResult(null);
    setAiError(null);
    setAiLoading(false);
    setAskEmptyHint(null);
    setNotebookStatus(null);
    setWorkspaceOpen(true);
    setSelectionUi(null);
  };

  const handleAskMyBook = async (questionOverride?: string) => {
    if (!activeDoc || aiLoading) return;
    const question = (questionOverride ?? askDraft).trim();
    if (isBlankAskQuestion(question)) {
      setAskEmptyHint("Type a question about this passage first.");
      return;
    }
    const resolved = resolveAskPassage();
    if (!resolved.chunk || !resolved.text || !resolved.snapshot) {
      setAskEmptyHint(null);
      setAiError("Select a passage, or open a page with text, before asking.");
      return;
    }
    const snapshot = resolved.snapshot;
    snapshotReading();
    askLastQuestionRef.current = question;
    setAskEmptyHint(null);
    setSelectedChunk(resolved.chunk);
    setLensText(resolved.text);
    setStudySource(resolved.text);
    setActiveLens("ask_my_book");
    setAiError(null);
    setNotebookStatus(null);
    setAiLoading(true);
    setWorkspaceOpen(true);
    lensAbortRef.current?.abort();
    const controller = new AbortController();
    lensAbortRef.current = controller;
    const requestId = lensRequestIdRef.current + 1;
    lensRequestIdRef.current = requestId;
    publishStudyLive(snapshot);
    const documentId = snapshot.documentId;
    try {
      const nearbyChunks = isolateAskChunks(snapshot.pageNumber);
      const activePageText = nearbyChunks
        .filter((item) => item.page_number === snapshot.pageNumber)
        .map((item) => item.text)
        .join("\n");
      const res = await fetch("/api/ai/lens", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          buildAskMyBookLensBody({
            documentId,
            documentHash: snapshot.documentHash,
            pageNumber: snapshot.pageNumber,
            sectionHeading: snapshot.sectionHeading,
            selectedText: snapshot.selectedText,
            selectionBoundingBox: resolved.chunk.bounding_box,
            studentQuestion: question,
            conversationHistory: askTurns,
            prakritiDosha: resolvedPrakritiDosha,
            activePageText,
            candidateChunks: nearbyChunks,
          })
        ),
        signal: controller.signal,
      });
      const data = (await res.json()) as AiGatewayExecutionResult & { error?: string };
      notifyAiHelpUsed();
      if (requestId !== lensRequestIdRef.current || !studySnapshotIsCurrent(snapshot, studyLiveRef.current)) {
        return;
      }
      const asked = data.payload?.askMyBook;
      const usable = Boolean(asked?.answer?.trim() || data.payload?.markdown_body?.trim());
      if (!res.ok || !usable) {
        setAiError(data.error ?? "We couldn't answer from this passage. Please try again.");
        return;
      }
      setAiResult(data);
      setAskTurns((current) => [
        ...current,
        {
          question: asked?.question ?? question,
          answer: asked?.answer ?? data.payload.markdown_body,
          sufficientSource: asked?.sufficientSource ?? true,
          citations: (data.payload.citations ?? []).map((item) => ({
            label: item.label,
            page_number: item.page_number,
            section_heading: item.section_heading,
          })),
        },
      ]);
      setAskDraft("");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      if (
        requestId !== lensRequestIdRef.current ||
        !studySnapshotIsCurrent(snapshot, studyLiveRef.current)
      ) {
        return;
      }
      setAiError("We couldn't answer from this passage. Please try again.");
    } finally {
      if (requestId === lensRequestIdRef.current) setAiLoading(false);
    }
  };

  const isolateAskChunks = (pageNumber = selectedChunk?.page_number ?? activePage) => {
    if (!activeDoc) return [];
    return activeDoc.chunks.filter((item) => Math.abs(item.page_number - pageNumber) <= 2);
  };

  const handleTriggerLens = async (
    lens: ReaderStudyLens,
    chunk = selectedChunk,
    selectedOverride?: string
  ) => {
    if (lens === "ask_my_book") {
      openAskMyBook(chunk, selectedOverride);
      return;
    }
    if (!activeDoc || aiLoading) return;
    const manual = (selectedOverride ?? lensText ?? "").trim();
    if (!manual) {
      setAiError("Select text first.");
      setActiveLens(lens);
      setAiResult(null);
      setAiLoading(false);
      setWorkspaceOpen(true);
      return;
    }
    const bound = resolveOpenPassage(lens, chunk, manual);
    if (!bound) {
      setAiError("Select text first.");
      setActiveLens(lens);
      setAiResult(null);
      setAiLoading(false);
      setWorkspaceOpen(true);
      return;
    }
    const snapshot = bound.snapshot;
    const studyChunk = bound.chunk;
    const sourceDocument = activeDoc;
    snapshotReading();
    lensAbortRef.current?.abort();
    const controller = new AbortController();
    lensAbortRef.current = controller;
    const requestId = lensRequestIdRef.current + 1;
    lensRequestIdRef.current = requestId;
    publishStudyLive(snapshot);
    setSelectedChunk(studyChunk);
    setLensText(snapshot.selectedText);
    setStudySource(snapshot.selectedText);
    setActiveLens(lens);
    setSelectedMcqOptions({});
    setAiResult(null);
    setAiError(null);
    setNotebookStatus(null);
    setAiLoading(true);
    setWorkspaceOpen(true);

    try {
      const res = await fetch("/api/ai/lens", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: snapshot.documentId,
          documentHash: snapshot.documentHash,
          pageNumber: snapshot.pageNumber,
          sectionHeading: snapshot.sectionHeading,
          selectedText: snapshot.selectedText,
          selectionBoundingBox: studyChunk.bounding_box,
          lensType: lens,
          prakritiDosha: resolvedPrakritiDosha,
          activePageText: snapshot.selectedText,
          candidateChunks: [],
        }),
        signal: controller.signal,
      });
      const data = (await res.json()) as AiGatewayExecutionResult & { error?: string };
      notifyAiHelpUsed();
      if (
        requestId !== lensRequestIdRef.current ||
        !studySnapshotIsCurrent(snapshot, studyLiveRef.current)
      ) {
        return;
      }
      const payload = data.payload;
      const usable =
        Boolean(payload?.markdown_body?.trim()) ||
        Boolean(payload?.mcqs?.length) ||
        Boolean(payload?.diagram) ||
        Boolean(payload?.explain) ||
        Boolean(payload?.illustrative) ||
        Boolean(payload?.revision) ||
        Boolean(payload?.story) ||
        Boolean(payload?.askMyBook?.answer);
      if (!res.ok || !usable) {
        setAiResult(null);
        const timedOut =
          data.providerErrorClass === "timeout" || data.geminiErrorClass === "timeout";
        setAiError(
          data.error ??
            (timedOut
              ? lens === "story"
                ? "The story took too long. Try again with a shorter selection."
                : lens === "illustrative"
                  ? "The illustration took too long. Try again with a shorter selection."
                  : "The study model timed out. Please try again."
              : "We couldn't explore this passage. Please try again.")
        );
        return;
      }
      setAiResult(data);
      if (lens === "test_me") {
        const saved = readQuizProgress(
          snapshot.documentId,
          snapshot.pageNumber,
          snapshot.selectedText,
          readerUserId
        );
        if (saved) setSelectedMcqOptions(saved.answers);
      }
      if (lens === "save_passage") {
        try {
          await persistSavedPassage(
            sourceDocument,
            studyChunk,
            snapshot.selectedText,
            payload.markdown_body,
            payload.citations
          );
          if (
            requestId !== lensRequestIdRef.current ||
            !studySnapshotIsCurrent(snapshot, studyLiveRef.current)
          ) {
            return;
          }
        } catch (error) {
          setNotebookStatus(null);
          setAiError(
            error instanceof Error
              ? error.message
              : "The passage was prepared, but My Notes did not save it."
          );
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      if (
        requestId !== lensRequestIdRef.current ||
        !studySnapshotIsCurrent(snapshot, studyLiveRef.current)
      ) {
        return;
      }
      setAiResult(null);
      setAiError("We couldn't explore this passage. Please try again.");
    } finally {
      if (requestId === lensRequestIdRef.current) setAiLoading(false);
    }
  };

  useEffect(() => {
    if (!activeDoc || !readerUserId && !scopeReady) return;
    const store = readSprintStore(readerUserId);
    const session =
      store.sessions.find((item) => item.id === sprintId) ?? activeSession(store.sessions);
    if (!session) return;
    const passage = resolveSprintPassage(session, activeDoc.chunks);
    if (!passage) return;
    const next = attachSprintMaterial(session, {
      documentId: activeDoc.id,
      documentTitle: activeDoc.title,
      chapter: session.chapter || passage.section_heading,
      passageText: session.passageText || passage.text,
      pageNumber: session.pageNumber || passage.page_number,
      sectionHeading: session.sectionHeading || passage.section_heading,
    });
    if (
      next.documentId !== session.documentId ||
      next.passageText !== session.passageText ||
      next.pageNumber !== session.pageNumber
    ) {
      upsertSprintSession(next, readerUserId);
    }
    if (initialLens === "test_me" && !autoQuizFiredRef.current && !aiLoading) {
      const chunk =
        activeDoc.chunks.find((item) => item.page_number === passage.page_number) ??
        activeDoc.chunks[0];
      if (chunk) {
        autoQuizFiredRef.current = true;
        void handleTriggerLens("test_me", chunk, passage.text);
      }
    }
  }, [activeDoc, aiLoading, initialLens, readerUserId, scopeReady, sprintId]);

  // Phones: scrolling down the book hides the bars, scrolling up (or reaching the top) brings
  // them back. The app's top bar and bottom tabs follow via data-reader-immersive (globals.css).
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host || typeof window === "undefined" || !window.matchMedia) return;
    const phone = window.matchMedia("(max-width: 639px)");
    let last = host.scrollTop;
    let hidden = false;
    // Hiding or showing the bars resizes the book area, and the browser reports that as a
    // scroll. Without a pause the bars flashed on and off in a loop (tester video, 9 Dec 2026).
    let settleUntil = 0;
    const setHidden = (next: boolean) => {
      if (next === hidden) return;
      hidden = next;
      settleUntil = performance.now() + 450;
      setPhoneBarsHidden(next);
    };
    const onScroll = () => {
      if (!phone.matches) return;
      const top = host.scrollTop;
      if (performance.now() < settleUntil) {
        last = top;
        return;
      }
      const delta = top - last;
      if (top < 40) setHidden(false);
      else if (delta > 24) setHidden(true);
      else if (delta < -24) setHidden(false);
      if (Math.abs(delta) > 24 || top < 40) last = top;
    };
    const onShowBars = () => {
      hidden = false;
      settleUntil = performance.now() + 450;
    };
    window.addEventListener("oryzen:reader-show-bars", onShowBars);
    host.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      host.removeEventListener("scroll", onScroll);
      window.removeEventListener("oryzen:reader-show-bars", onShowBars);
    };
  }, [documentReady]);

  useEffect(() => {
    const root = document.documentElement;
    if (phoneBarsHidden && !workspaceOpen) root.dataset.readerImmersive = "on";
    else delete root.dataset.readerImmersive;
    return () => {
      delete root.dataset.readerImmersive;
    };
  }, [phoneBarsHidden, workspaceOpen]);

  const openStudyScope = (kind: "page" | "chapter" | "book") => {
    if (!activeDoc) return;
    const scope =
      kind === "page"
        ? pageScope(activeDoc, activePage)
        : kind === "chapter"
          ? chapterScope(activeDoc, activePage)
          : bookScope(activeDoc, activeDoc.title);
    if (!scope) {
      setUploadStatus("This page has no readable text to study. Try another page.");
      return;
    }
    setSelectionUi(null);
    setStudyScope(scope);
  };

  const toggleBookmarkHere = () => {
    if (!activeDoc) return;
    const chapter = activeDoc.chapters.find((item) => item.pageNumber <= activePage)?.title ?? `Page ${activePage}`;
    setBookmarks(toggleBookmark({ documentId: activeDoc.id, pageNumber: activePage, label: chapter }, readerUserId));
    void pushReaderAccountCopy(readerUserId);
  };

  const closeWorkspace = () => {
    setWorkspaceOpen(false);
    setAiError(null);
    restoreReading();
  };

  const toggleFullscreen = async () => {
    const root = workspaceRootRef.current;
    if (!root) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    await root.requestFullscreen().catch(() => undefined);
  };

  return (
    <div
      ref={workspaceRootRef}
      data-testid="pdf-reading-canvas"
      data-fit-mode={fitMode}
      data-page-scale={zoomScale}
      className="relative flex h-full min-h-0 min-w-0 w-full flex-col overflow-hidden bg-canvas"
    >
      <Suspense fallback={null}>
        <SprintDock
          quizCompleted={Boolean(aiResult?.payload.mcqs && activeLens === "test_me")}
          notesSaved={notebookStatus === "saved"}
        />
      </Suspense>
      <div
        data-testid="reader-toolbar"
        className="relative hidden w-full min-w-0 max-w-full shrink-0 flex-nowrap items-center gap-0.5 overflow-x-auto whitespace-nowrap *:shrink-0 border-b border-line px-1.5 py-1 sm:flex"
      >
        <label className="btn-secondary cursor-pointer px-2.5 py-1 text-[11px]">
          <FileUp className="h-4 w-4" />
          Open
          <input
            ref={bindFileInput}
            type="file"
            accept="application/pdf"
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>
        {documents.length > 0 ? (
          <select
            aria-label="Document"
            value={activeDoc?.id ?? ""}
            onChange={(event) => {
              const next = documents.find((doc) => doc.id === event.target.value);
              if (!next || next.id === activeDoc?.id) return;
              void switchDocument(next);
            }}
            className="field-input max-w-[11rem] cursor-pointer py-0.5 text-[11px]"
          >
            {documents.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.title}
              </option>
            ))}
          </select>
        ) : null}
        <button
          type="button"
          disabled={!documentReady}
          onClick={() => {
            if (documentReady) setContentsOpen(true);
          }}
          className="btn-ghost px-2 text-[11px] disabled:opacity-40"
        >
          Contents
        </button>
        {activeDoc ? (
          <button
            type="button"
            data-testid="reader-bookmark-page"
            onClick={() => {
              const chapter =
                activeDoc.chapters.find((item) => item.pageNumber <= activePage)?.title ??
                `Page ${activePage}`;
              setBookmarks(
                toggleBookmark(
                  {
                    documentId: activeDoc.id,
                    pageNumber: activePage,
                    label: chapter,
                  },
                  readerUserId
                )
              );
              void pushReaderAccountCopy(readerUserId);
            }}
            className="btn-ghost px-2 text-[11px]"
          >
            {bookmarks.some((item) => item.pageNumber === activePage)
              ? "Bookmarked"
              : "Bookmark"}
          </button>
        ) : null}
        <button
          type="button"
          disabled={!documentReady}
          onClick={() => {
            if (documentReady) setGridOpen(true);
          }}
          className="btn-ghost px-2 text-[11px] disabled:opacity-40"
        >
          Pages
        </button>
        <button
          type="button"
          disabled={!documentReady}
          onClick={() => {
            if (documentReady) setAnnotationsOpen(true);
          }}
          className="btn-ghost px-2 text-[11px] disabled:opacity-40"
        >
          Notes
        </button>
        <button
          type="button"
          data-testid="transform-open"
          disabled={!documentReady}
          onClick={() => {
            if (documentReady) setTransformOpen(true);
          }}
          className="btn-ghost px-2 text-[11px] disabled:opacity-40"
        >
          Transform
        </button>
        <button
          type="button"
          data-testid="ask-my-book-open"
          disabled={!documentReady}
          onClick={() => {
            if (documentReady) openAskMyBook();
          }}
          className="btn-ghost px-2 text-[11px] disabled:opacity-40"
        >
          Ask My Book
        </button>
        <button
          type="button"
          aria-label="Previous Page"
          disabled={!documentReady || activePage <= 1}
          onClick={() => void handleGoToPage(activePage - 1)}
          className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg text-heading disabled:opacity-40"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="min-w-[3.25rem] text-center text-[11px] font-medium text-muted" data-testid="reader-page-indicator">
          {documentReady ? `${activePage} / ${totalPages}` : "—"}
          {documentReady ? (
            <span data-testid="ram-window-indicator" className="sr-only">
              Pages {ramWindowPages.join("–")}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          aria-label="Next Page"
          disabled={!documentReady || activePage >= totalPages}
          onClick={() => handleGoToPage(activePage + 1)}
          className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg text-heading disabled:opacity-40"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
        <button
          type="button"
          data-testid="fit-page-btn"
          aria-pressed={fitMode === "page"}
          disabled={!documentReady}
          onClick={() => chooseFit("page")}
          className={`inline-flex min-h-11 items-center rounded-lg px-2 text-[11px] disabled:opacity-40 ${
            fitMode === "page" ? "bg-selected text-heading" : "text-ink hover:bg-beige-2"
          }`}
        >
          Fit Page
        </button>
        <button
          type="button"
          data-testid="fit-width-btn"
          aria-pressed={fitMode === "width"}
          disabled={!documentReady}
          onClick={() => chooseFit("width")}
          className={`inline-flex min-h-11 items-center rounded-lg px-2 text-[11px] disabled:opacity-40 ${
            fitMode === "width" ? "bg-selected text-heading" : "text-ink hover:bg-beige-2"
          }`}
        >
          Fit Width
        </button>
        <button
          type="button"
          aria-label="Zoom Out"
          data-testid="zoom-out-btn"
          disabled={!documentReady}
          onClick={() => {
            setFitMode("custom");
            setCustomZoom(clampFitZoom(zoomScale - 0.15));
          }}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-heading disabled:opacity-40"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="Zoom In"
          data-testid="zoom-in-btn"
          disabled={!documentReady}
          onClick={() => {
            setFitMode("custom");
            setCustomZoom(clampFitZoom(zoomScale + 0.15));
          }}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-heading disabled:opacity-40"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          type="button"
          data-testid="reset-zoom-btn"
          disabled={!documentReady}
          onClick={() => chooseFit(anchorFitRef.current)}
          className="inline-flex min-h-11 items-center rounded-lg px-2 text-[11px] text-ink hover:bg-beige-2 disabled:opacity-40"
        >
          Reset Zoom
        </button>
        <button
          type="button"
          data-testid="reader-fullscreen-btn"
          onClick={() => void toggleFullscreen()}
          className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg text-heading"
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      </div>

      <ReaderPhoneBar
        ready={documentReady}
        hidden={phoneBarsHidden && !workspaceOpen}
        title={activeDoc?.title ?? ""}
        page={activePage}
        totalPages={totalPages}
        documents={documents.map((doc) => ({ id: doc.id, title: doc.title }))}
        activeId={activeDoc?.id ?? null}
        bookmarked={bookmarks.some((item) => item.pageNumber === activePage)}
        fitMode={fitMode}
        sharedCount={sharedNotes.notes.length}
        canAddOwnNotes={sharedNotes.available}
        onPrev={() => void handleGoToPage(activePage - 1)}
        onNext={() => void handleGoToPage(activePage + 1)}
        onOpenFile={() => fileInputRef.current?.click()}
        onSwitch={(id) => {
          const next = documents.find((doc) => doc.id === id);
          if (next && next.id !== activeDoc?.id) void switchDocument(next);
        }}
        onContents={() => setContentsOpen(true)}
        onPages={() => setGridOpen(true)}
        onNotes={() => setAnnotationsOpen(true)}
        onBookmark={toggleBookmarkHere}
        onTransform={() => setTransformOpen(true)}
        onAsk={() => openAskMyBook()}
        onFit={(mode) => chooseFit(mode)}
        onZoom={(delta) => {
          setFitMode("custom");
          setCustomZoom(clampFitZoom(zoomScale + delta));
        }}
        onResetZoom={() => chooseFit(anchorFitRef.current)}
        onFullscreen={() => void toggleFullscreen()}
        onStudy={openStudyScope}
        onSharedNotes={() => setSharedPanel({ open: true, noteId: null })}
        onAddOwnNotes={() => setSharedPanel({ open: true, noteId: null, upload: true })}
      />

      {uploadStatus ? (
        <p
          data-testid="reader-upload-status"
          data-upload-token={uploadToken}
          className={`items-center gap-2 px-3 py-1 text-xs text-muted ${phoneBarsHidden && !workspaceOpen ? "hidden sm:flex" : "flex"}`}
        >
          <FileCheck2 className="h-4 w-4 shrink-0" />
          <span>{uploadStatus}</span>
        </p>
      ) : null}

      {documentReady && activeDoc && !workspaceOpen ? (
        <div className="hidden sm:block">
        <StudyScopeBar
          disabled={aiLoading || activeDoc.chunks.length === 0}
          onPick={openStudyScope}
        />
        </div>
      ) : null}
      {documentReady && activeDoc && !workspaceOpen ? (
        <div className={sharedNotes.notes.length === 0 || phoneBarsHidden ? "hidden sm:block" : undefined}>
        <SharedNotesBanner
          count={sharedNotes.notes.length}
          onOpen={() => setSharedPanel({ open: true, noteId: null })}
          onAddOwn={sharedNotes.available ? () => setSharedPanel({ open: true, noteId: null, upload: true }) : undefined}
        />
        </div>
      ) : null}

      <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
        <div
          ref={canvasHostRef}
          data-testid="pdf-scroll-host"
          className="relative min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain"
          style={{ touchAction: "auto" }}
        >
          <div
            data-testid="pdf-page-stage"
            className={
              documentReady
                ? `flex min-h-full min-w-full w-max p-1 ${
                    // Only Fit Page centres a short page; otherwise reading starts at the top, with no gap.
                    fitMode !== "page" ||
                    (pageGeometry && pageGeometry.height * zoomScale > Math.max(0, viewportBox.height - FIT_PAGE_PADDING))
                      ? "items-start"
                      : "items-center"
                  } ${
                    fitMode === "width" ||
                    (pageGeometry &&
                      pageGeometry.width * zoomScale > Math.max(0, viewportBox.width - FIT_WIDTH_PADDING))
                      ? "justify-start"
                      : "justify-center"
                  }`
                : "flex min-h-full w-full items-center justify-center p-6"
            }
          >
            {!documentReady ? (
              <p
                className="max-w-sm rounded-2xl border border-dashed border-line bg-canvas-2 px-6 py-10 text-center text-sm leading-relaxed text-muted"
                data-testid="pdf-empty-state"
              >
                {libraryOpening
                  ? "Opening your books…"
                  : "Open a document to start reading. Ask My Book and Transform My Book are available after a PDF is open."}
              </p>
            ) : (
              <>
            {ramWindowPages.map((pageNumber) => {
              const pageChunks =
                activeDoc?.chunks.filter((chunk) => chunk.page_number === pageNumber) ?? [];
              if (pageNumber !== activePage) {
                return (
                  <div
                    key={`hidden-${activeDoc?.id ?? "none"}-${pageNumber}`}
                    data-testid={`pdf-mounted-page-${pageNumber}`}
                    className="hidden"
                  />
                );
              }
              return (
                <PdfPageCanvas
                  key={`${activeDoc?.id ?? "none"}-${pageNumber}`}
                  pageNumber={pageNumber}
                  isActivePage
                  zoomScale={zoomScale}
                  pdfBytes={activePdfBytes}
                  pageChunks={pageChunks}
                  theme={theme}
                  marks={visibleMarks}
                  onPageGeometry={handlePageGeometry}
                  onAddMark={handleAddMark}
                  onAddNote={handleAddMarginNote}
                  onStudyText={(kind, text, chunk) => {
                    if (!activeDoc) return;
                    setSelectionUi(null);
                    if (kind === "sentence") {
                      const page = chunk.page_number || activePage;
                      setShareScope({ label: `Page ${page}`, from: page, to: page });
                      void handleTriggerLens("explain", chunk, text);
                      return;
                    }
                    setStudyScope({
                      kind: "paragraph",
                      label: "This paragraph",
                      text,
                      pageNumber: chunk.page_number || activePage,
                      pages: { from: chunk.page_number || activePage, to: chunk.page_number || activePage },
                    });
                  }}
                  onSelection={(chunk, selection) => {
                    if (selection?.text.trim()) setShareScope(null);
                    if (!activeDoc) return;
                    const manual = selection?.text?.replace(/\s+/g, " ").trim() ?? "";
                    if (!manual) {
                      if (workspaceOpen) return;
                      setSelectedChunk(null);
                      setLensText(null);
                      setStudySource(null);
                      setSelectionUi(null);
                      return;
                    }
                    const page = chunk.page_number || activePage;
                    const onPage = acceptSelectionText(
                      manual,
                      chunk,
                      activeDoc.chunks,
                      activeDoc.id,
                      page
                    );
                    const accepted = onPage ?? manual;
                    const owner =
                      activeDoc.chunks.find(
                        (item) =>
                          item.page_number === page && item.text.toLowerCase().includes(accepted.slice(0, 48).toLowerCase())
                      ) ?? chunk;
                    if (!owner) return;
                    if (aiLoading || lensAbortRef.current) {
                      lensAbortRef.current?.abort();
                      lensAbortRef.current = null;
                      lensRequestIdRef.current += 1;
                      studyLiveRef.current = {
                        documentId: activeDoc.id,
                        pageNumber: page,
                        lens: "",
                        selectedText: "",
                      };
                      setAiLoading(false);
                      setAiResult(null);
                    }
                    setSelectedChunk(owner);
                    setLensText(accepted);
                    setStudySource(accepted);
                    setSelectionUi(selection);
                    setAiError(null);
                    setNotebookStatus(null);
                  }}
                />
              );
            })}
            {Array.from({ length: totalPages }, (_, idx) => idx + 1)
              .filter((pageNumber) => !ramWindowPages.includes(pageNumber))
              .map((pageNumber) => (
                <div
                  key={`unmounted-${pageNumber}`}
                  data-testid={`pdf-unmounted-placeholder-${pageNumber}`}
                  className="sr-only"
                >
                  Page {pageNumber}
                </div>
              ))}
              </>
            )}
          </div>
        </div>

        <StudyWorkspace
          open={workspaceOpen}
          isMobile={isMobile}
          title={aiResult?.payload.title ?? "Study response"}
          pageRef={
            selectedChunk
              ? `p. ${selectedChunk.page_number}${
                  activeDoc ? ` · ${activeDoc.title}` : ""
                }`
              : null
          }
          loading={aiLoading}
          error={aiError}
          notebookStatus={notebookStatus}
          result={aiResult}
          lens={activeLens}
          selectedMcqOptions={selectedMcqOptions}
          selectedText={studySource?.trim() || lensText?.trim() || ""}
          onSaveGenerated={
            activeLens === "illustrative" || activeLens === "story" ? saveGeneratedOutput : undefined
          }
          shareSlot={
            activeDoc && sharedNotes.available && aiResult && !aiLoading && isSharedKind(activeLens) && aiResult.payload.markdown_body
              ? (() => {
                  const page = selectedChunk?.page_number ?? activePage;
                  const scope = shareScope ?? { label: `Page ${page}`, from: page, to: page };
                  return (
                    <ShareToBook
                      key={`${activeLens}-${scope.from}-${scope.to}-${aiResult.payload.title ?? ""}`}
                      target={{ fileHash: activeDoc.fileHash, bookTitle: activeDoc.title, scopeLabel: scope.label, pageFrom: scope.from, pageTo: scope.to }}
                      kind={activeLens}
                      title={(aiResult.payload.title || scope.label).slice(0, 200)}
                      body={aiResult.payload.markdown_body}
                      onShared={sharedNotes.reload}
                    />
                  );
                })()
              : undefined
          }
          askDraft={askDraft}
          askTurns={askTurns}
          askEmptyHint={askEmptyHint}
          onAskDraftChange={(value) => {
            setAskDraft(value);
            if (askEmptyHint) setAskEmptyHint(null);
          }}
          onAsk={() => {
            void handleAskMyBook();
          }}
          onPickMcq={(questionIndex, optionIndex) => {
            setSelectedMcqOptions((current) => {
              const next = { ...current, [questionIndex]: optionIndex };
              if (activeDoc && selectedChunk && aiResult?.payload.mcqs) {
                const selected = (lensText?.trim() || selectedChunk.text).trim();
                const misses = identifyIncorrectAnswers(aiResult.payload.mcqs, next);
                const weakConcepts = weakConceptsFromMisses(misses);
                const completed =
                  Object.keys(next).length === aiResult.payload.mcqs.length;
                const progress = writeQuizProgress(
                  {
                    documentId: activeDoc.id,
                    documentTitle: activeDoc.title,
                    pageNumber: selectedChunk.page_number,
                    selectionKey: selectionKeyFromText(selected),
                    answers: next,
                    weakConcepts,
                    completed,
                    updatedAt: new Date().toISOString(),
                  },
                  readerUserId
                );
                void pushReaderAccountCopy(readerUserId);
                if (completed) {
                  void persistQuizProgressNote(progress).then((saved) => {
                    setNotebookStatus(
                      saved.notebook === "saved"
                        ? "Quiz progress saved to My Notes."
                        : saved.notebook === "device_only"
                          ? "Quiz progress saved on this device. Sign in to keep it in My Notes."
                          : "Quiz progress saved on this device."
                    );
                  });
                }
              }
              return next;
            });
          }}
          onRetry={() => {
            if (activeLens === "ask_my_book") {
              void handleAskMyBook(askLastQuestionRef.current || askDraft);
              return;
            }
            if (activeLens && selectedChunk) {
              void handleTriggerLens(activeLens, selectedChunk, lensText ?? undefined);
            }
          }}
          onClose={closeWorkspace}
        />
      </div>

      {selectionUi && lensText?.trim() && selectedChunk && !workspaceOpen ? (
        <HighlightToolbar
          selectedText={lensText.trim()}
          pageNumber={selectedChunk.page_number}
          sectionHeading={selectedChunk.section_heading}
          activeLens={activeLens}
          loading={aiLoading}
          top={selectionUi.top}
          left={selectionUi.left}
          recommendedLensIds={recommendedStudyLenses(resolvedPrakritiDosha)}
          onSelectLens={(lens) => {
            const exact = (lensText ?? "").trim();
            if (!exact) {
              setAiError("Select text first.");
              setActiveLens(lens);
              setAiResult(null);
              setWorkspaceOpen(true);
              return;
            }
            void handleTriggerLens(lens, selectedChunk, exact);
          }}
          onHighlight={() => {
            if (!selectedChunk || !selectionUi || !activeDoc) return;
            const mark = markForPassageQuote(
              activeDoc.chunks,
              selectedChunk.page_number,
              selectionUi.text,
              "highlight"
            );
            if (mark) handleAddMark(mark);
          }}
          onUnderline={() => {
            if (!selectedChunk || !selectionUi || !activeDoc) return;
            const mark = markForPassageQuote(
              activeDoc.chunks,
              selectedChunk.page_number,
              selectionUi.text,
              "underline"
            );
            if (mark) handleAddMark(mark);
          }}
          onClearSelection={() => {
            setSelectedChunk(null);
            setLensText(null);
            setStudySource(null);
            setSelectionUi(null);
            setActiveLens(null);
          }}
        />
      ) : null}

      {contentsOpen ? (
        <ContentsModal
          chapters={activeDoc?.chapters ?? []}
          activePage={activePage}
          bookmarks={bookmarks}
          pageBookmarked={bookmarks.some((item) => item.pageNumber === activePage)}
          onToggleBookmark={
            activeDoc
              ? () => {
                  const chapter =
                    activeDoc.chapters.find((item) => item.pageNumber <= activePage)
                      ?.title ?? `Page ${activePage}`;
                  setBookmarks(
                    toggleBookmark(
                      {
                        documentId: activeDoc.id,
                        pageNumber: activePage,
                        label: chapter,
                      },
                      readerUserId
                    )
                  );
                  void pushReaderAccountCopy(readerUserId);
                }
              : undefined
          }
          onJump={handleGoToPage}
          onClose={() => setContentsOpen(false)}
        />
      ) : null}
      {gridOpen ? (
        <PageGridModal
          pageCount={totalPages}
          activePage={activePage}
          chunks={activeDoc?.chunks ?? []}
          onJump={handleGoToPage}
          onClose={() => setGridOpen(false)}
        />
      ) : null}
      {annotationsOpen ? (
        <AnnotationsDrawer
          title={activeDoc?.title ?? "Reading annotations"}
          documentId={activeDoc?.id ?? null}
          chunks={activeDoc?.chunks ?? []}
          marks={visibleMarks}
          notes={marginNotes}
          onJump={handleGoToPage}
          onClose={() => setAnnotationsOpen(false)}
        />
      ) : null}
      {phoneBarsHidden && !workspaceOpen && documentReady ? (
        <button
          type="button"
          onClick={() => {
            window.dispatchEvent(new Event("oryzen:reader-show-bars"));
            setPhoneBarsHidden(false);
          }}
          className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-40 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-heading/90 px-4 text-xs font-semibold shadow-lg sm:hidden"
          style={{ color: "var(--bg)" }}
          data-testid="reader-phone-show-bars"
        >
          {activePage}/{totalPages} · Tools
        </button>
      ) : null}
      {studyScope && activeDoc ? (
        <StudySheet
          scope={studyScope}
          busy={aiLoading}
          onClose={() => setStudyScope(null)}
          existing={notesCovering(sharedNotes.notes, studyScope.pages.from, studyScope.pages.to)}
          onOpenExisting={(noteId) => {
            setStudyScope(null);
            setSharedPanel({ open: true, noteId });
          }}
          onChoose={(lens) => {
            const scope = studyScope;
            setStudyScope(null);
            setShareScope({ label: scope.label, from: scope.pages.from, to: scope.pages.to });
            const chunk =
              activeDoc.chunks.find((item) => item.page_number === scope.pageNumber) ?? activeDoc.chunks[0] ?? null;
            void handleTriggerLens(lens, chunk, scope.text);
          }}
        />
      ) : null}
      {sharedPanel.open ? (
        <SharedNotesPanel
          notes={sharedNotes.notes}
          initialOpenId={sharedPanel.noteId}
          startInUpload={Boolean(sharedPanel.upload)}
          upload={
            activeDoc && sharedNotes.available
              ? {
                  fileHash: activeDoc.fileHash,
                  bookTitle: activeDoc.title,
                  // Chapters, with long ones (or books without chapters) in 12-page parts, like the Book Path.
                  parts: buildBookPath(activeDoc, { reached: {}, doneLessons: [], passedUnits: {} }).map((unit) => ({
                    label: /^Part \d+$/.test(unit.title)
                      ? `Pages ${unit.from}–${unit.to}`
                      : `${unit.title.slice(0, 100)} (p. ${unit.from}–${unit.to})`,
                    from: unit.from,
                    to: unit.to,
                  })),
                }
              : undefined
          }
          onChanged={sharedNotes.reload}
          onClose={() => setSharedPanel({ open: false, noteId: null })}
          onOpenPage={(page) => {
            setSharedPanel({ open: false, noteId: null });
            void handleGoToPage(page);
          }}
        />
      ) : null}
      <TransformDialog
        open={transformOpen}
        pdfDocument={activeDoc}
        onClose={() => setTransformOpen(false)}
      />
    </div>
  );
}
