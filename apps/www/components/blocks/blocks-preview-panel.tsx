// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

"use client";

import { cn } from "@workspace/ui/lib/utils";
import { ChevronDown, MousePointerClick } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";

import { useBlocksMobileChrome } from "./blocks-mobile-chrome-context";
import {
  blocksPreviewMobilePanelClassName,
  blocksPreviewToolbarRowClassName,
} from "./blocks-preview-classes";
import { BlocksPreviewLoadingOverlay } from "./blocks-preview-loading";
import { ComponentPagePreviewToolbar } from "./blocks-preview-toolbar";
import { ComponentPageSourcePanel } from "./blocks-source-panel";
import { useBlocksStackedLayout } from "./use-blocks-stacked-layout";

interface ComponentPagePreviewPanelProps {
  className?: string;
  /** "Open in new tab" target. Defaults to `/examples/blocks/<registryName>`. */
  exampleUrl?: string;
  isExpanded: boolean;
  /** Restart handler. Defaults to reloading the preview iframe. */
  onRestart?: () => void;
  onToggleExpanded: () => void;
  /**
   * Custom preview rendered in place of the registry iframe (e.g. the Flutter
   * runtime on `/flows`). Hides the loading overlay, and the source panel
   * unless `sourceUrl` is given.
   */
  preview?: ReactNode;
  previewName: string;
  registryName: string;
  /** Multi-file source endpoint for the source panel (see `ComponentPageSourcePanel`). */
  sourceUrl?: string;
  sticky?: boolean;
}

const mobileDockTransition = {
  type: "spring",
  bounce: 0,
  duration: 0.28,
} as const;

export function ComponentPagePreviewPanel({
  previewName: _previewName,
  registryName,
  className,
  exampleUrl: exampleUrlProp,
  isExpanded,
  onRestart,
  onToggleExpanded,
  preview,
  sourceUrl,
  sticky = true,
}: ComponentPagePreviewPanelProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [mounted, setMounted] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);
  const [isSourceOpen, setIsSourceOpen] = useState(false);
  const [isSourceLoading, setIsSourceLoading] = useState(false);
  const isStacked = useBlocksStackedLayout();
  const { setToolbar } = useBlocksMobileChrome();
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    setMounted(true);
  }, []);

  const exampleUrl = exampleUrlProp ?? `/examples/blocks/${registryName}`;
  const hasCustomPreview = preview !== undefined;
  const hasSource = !hasCustomPreview || Boolean(sourceUrl);
  const isPreviewLoaded = hasCustomPreview || iframeLoaded;

  const handleRestart = useCallback(() => {
    if (onRestart) {
      onRestart();
      return;
    }
    setIframeLoaded(false);
    setPreviewKey((current) => current + 1);
  }, [onRestart]);

  // Synchronize live theme toggle directly with the iframe DOM and via postMessage
  const syncIframeTheme = useCallback(
    (theme?: string) => {
      const activeTheme = theme || resolvedTheme || "dark";
      const isDark = activeTheme === "dark";
      try {
        const doc = iframeRef.current?.contentDocument;
        if (doc?.documentElement) {
          doc.documentElement.classList.toggle("dark", isDark);
          doc.documentElement.classList.toggle("light", !isDark);
          doc.documentElement.style.colorScheme = activeTheme;
        }
      } catch {
        // Cross-origin fallback
      }

      try {
        iframeRef.current?.contentWindow?.postMessage(
          { type: "blocks-theme-change", theme: activeTheme },
          "*"
        );
      } catch {
        // Ignore
      }
    },
    [resolvedTheme]
  );

  useEffect(() => {
    syncIframeTheme(resolvedTheme);
  }, [resolvedTheme, syncIframeTheme]);

  // Listen for iframe readiness or dismiss loading overlay after fallback timeout
  useEffect(() => {
    if (previewKey < 0) {
      return;
    }
    function handleMessage(event: MessageEvent) {
      if (event.data?.type === "blocks-preview-ready") {
        setIframeLoaded(true);
        syncIframeTheme(resolvedTheme);
      }
    }

    // Check if iframe is already loaded
    try {
      if (
        iframeRef.current?.contentDocument?.readyState === "complete" &&
        iframeRef.current.contentDocument.location.pathname !== "blank"
      ) {
        setIframeLoaded(true);
        syncIframeTheme(resolvedTheme);
      }
    } catch {
      // Cross-origin
    }

    // Safety timeout: dismiss loading overlay after 1.2s so it never gets stuck
    const safetyTimer = setTimeout(() => {
      setIframeLoaded(true);
      syncIframeTheme(resolvedTheme);
    }, 1200);

    window.addEventListener("message", handleMessage);
    return () => {
      clearTimeout(safetyTimer);
      window.removeEventListener("message", handleMessage);
    };
  }, [previewKey, resolvedTheme, syncIframeTheme]);

  const [isDocsHeaderVisible, setIsDocsHeaderVisible] = useState(false);

  useEffect(() => {
    if (!isStacked) {
      return;
    }

    const target = document.querySelector<HTMLElement>(
      "[data-blocks-docs-header]"
    );
    if (!target) {
      return;
    }

    if (typeof IntersectionObserver !== "undefined") {
      const observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) {
            return;
          }
          const isSeen =
            entry.isIntersecting ||
            entry.boundingClientRect.top <= window.innerHeight;
          setIsDocsHeaderVisible(isSeen);
          if (isSeen) {
            setIsInteracting(false);
          }
        },
        { threshold: [0, 1] }
      );
      observer.observe(target);

      return () => {
        observer.disconnect();
      };
    }

    const scroller = document.querySelector<HTMLElement>(
      "[data-blocks-scroll-root]"
    );

    let rafId: number | null = null;
    const updateVisibility = () => {
      if (rafId !== null) {
        return;
      }
      rafId = requestAnimationFrame(() => {
        rafId = null;
        const rect = target.getBoundingClientRect();
        const isSeen = rect.top <= window.innerHeight;
        setIsDocsHeaderVisible(isSeen);
        if (isSeen) {
          setIsInteracting(false);
        }
      });
    };

    updateVisibility();
    scroller?.addEventListener("scroll", updateVisibility, { passive: true });
    window.addEventListener("scroll", updateVisibility, { passive: true });

    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      scroller?.removeEventListener("scroll", updateVisibility);
      window.removeEventListener("scroll", updateVisibility);
    };
  }, [isStacked]);

  // When interacting with demo on mobile, contain scroll chaining so swipes don't drag the outer page
  useEffect(() => {
    if (!(isInteracting && isStacked)) {
      return;
    }
    const scroller = document.querySelector<HTMLElement>(
      "[data-blocks-scroll-root]"
    );
    if (!scroller) {
      return;
    }
    const prevOverscroll = scroller.style.overscrollBehavior;
    scroller.style.overscrollBehavior = "contain";
    return () => {
      scroller.style.overscrollBehavior = prevOverscroll;
    };
  }, [isInteracting, isStacked]);

  const handleScrollToDocs = useCallback(() => {
    setIsInteracting(false);
    const scroller = document.querySelector<HTMLElement>(
      "[data-blocks-scroll-root]"
    );
    const docsHeader = document.querySelector<HTMLElement>(
      "[data-blocks-docs-header]"
    );
    const docsPanel = document.querySelector<HTMLElement>(
      "[data-blocks-docs-panel]"
    );
    const target = docsHeader || docsPanel;
    if (!target) {
      return;
    }

    if (scroller && scroller.scrollHeight > scroller.clientHeight) {
      const scrollerRect = scroller.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const targetScrollTop =
        scroller.scrollTop + (targetRect.top - scrollerRect.top);
      scroller.scrollTo({
        top: Math.max(0, targetScrollTop - 64),
        behavior: "smooth",
      });
    } else {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const handleToggleSource = useCallback(() => {
    if (isSourceOpen) {
      setIsSourceOpen(false);
      return;
    }

    if (isExpanded) {
      onToggleExpanded();
    }
    setIsSourceOpen(true);
  }, [isExpanded, isSourceOpen, onToggleExpanded]);

  const handleToggleExpanded = useCallback(() => {
    setIsSourceOpen(false);
    onToggleExpanded();
  }, [onToggleExpanded]);

  const handleCloseSource = useCallback(() => {
    setIsSourceOpen(false);
  }, []);

  const previewToolbar = useMemo(
    () => (
      <ComponentPagePreviewToolbar
        exampleUrl={exampleUrl}
        hasSourceCode={hasSource}
        isExpanded={isExpanded}
        isLoadingPreview={!isPreviewLoaded}
        isSourceLoading={isSourceLoading}
        isSourceOpen={isSourceOpen}
        onRestart={handleRestart}
        onToggleExpanded={handleToggleExpanded}
        onToggleSource={handleToggleSource}
      />
    ),
    [
      exampleUrl,
      handleRestart,
      handleToggleExpanded,
      handleToggleSource,
      hasSource,
      isPreviewLoaded,
      isExpanded,
      isSourceLoading,
      isSourceOpen,
    ]
  );

  useEffect(() => {
    if (!isStacked || isExpanded) {
      setToolbar(null);
      return;
    }

    setToolbar(previewToolbar);
    return () => setToolbar(null);
  }, [isExpanded, isStacked, previewToolbar, setToolbar]);

  return (
    <div
      className={cn(
        "border-border/50 bg-secondary relative flex w-full flex-col border",
        "rounded-2xl max-lg:rounded-3xl",
        "max-lg:flex-none max-lg:overflow-hidden lg:min-h-0 lg:flex-1 lg:overflow-hidden",
        blocksPreviewMobilePanelClassName,
        sticky && "lg:h-full",
        className
      )}
    >
      <div className={cn(blocksPreviewToolbarRowClassName, "max-lg:hidden")}>
        {previewToolbar}
      </div>

      <div className="bg-background relative isolate w-full flex-1 transform-gpu overflow-hidden max-lg:h-full max-lg:rounded-3xl lg:h-full lg:min-h-[520px] lg:rounded-b-2xl">
        {hasCustomPreview ? (
          // Always interactive: a custom preview (the framed Flutter runtime)
          // is a touch target in its own right, and the page still scrolls
          // from the canvas around it.
          <div className="pointer-events-auto size-full">{preview}</div>
        ) : null}
        {!(hasCustomPreview || iframeLoaded) && <BlocksPreviewLoadingOverlay />}
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Native iframe onLoad state tracking. */}
        {hasCustomPreview ? null : (
          <iframe
            className={cn(
              "bg-background size-full border-0 max-lg:rounded-3xl lg:rounded-none lg:rounded-b-2xl",
              isStacked && !isExpanded && !isInteracting
                ? "pointer-events-none"
                : "pointer-events-auto"
            )}
            key={`${registryName}-${previewKey}`}
            onLoad={() => {
              setIframeLoaded(true);
              syncIframeTheme(resolvedTheme);
            }}
            ref={iframeRef}
            sandbox="allow-scripts allow-forms allow-popups"
            src={exampleUrl}
            title={`${registryName} preview`}
          />
        )}
      </div>

      {/* Mobile floating actions (Jump to Docs & Toggle Interaction) */}
      {mounted &&
        isStacked &&
        !isExpanded &&
        createPortal(
          <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center lg:hidden">
            <AnimatePresence>
              {!isDocsHeaderVisible && (
                <motion.div
                  animate={{ opacity: 1, y: 0 }}
                  className="pointer-events-auto flex items-center gap-2"
                  exit={{ opacity: 0, y: 16 }}
                  initial={{ opacity: 0, y: 16 }}
                  key="blocks-mobile-dock"
                  layout
                  transition={mobileDockTransition}
                >
                  {hasCustomPreview ? null : (
                    <motion.button
                      aria-label={
                        isInteracting
                          ? "Lock interaction to scroll page"
                          : "Touch to interact with demo"
                      }
                      className={cn(
                        "flex items-center gap-1.5 rounded-full px-3.5 py-1.5",
                        "border text-xs font-medium transition-colors duration-200 active:scale-95",
                        "shadow-[0_8px_32px_rgba(0,0,0,0.2)] backdrop-blur-xl",
                        isInteracting
                          ? "border-foreground/20 bg-foreground text-background hover:bg-foreground/90 shadow-md dark:border-white/20"
                          : "border-border/60 bg-background/90 text-foreground/90 hover:bg-background hover:text-foreground dark:border-white/10 dark:bg-[#121212]/90"
                      )}
                      layout
                      onClick={() => setIsInteracting((current) => !current)}
                      transition={mobileDockTransition}
                      type="button"
                    >
                      <motion.span
                        className="inline-flex shrink-0 items-center justify-center"
                        layout="position"
                        transition={mobileDockTransition}
                      >
                        <MousePointerClick className="size-3.5" />
                      </motion.span>
                      <motion.span
                        className="inline-flex items-center overflow-hidden"
                        layout="position"
                        transition={mobileDockTransition}
                      >
                        <AnimatePresence initial={false} mode="popLayout">
                          <motion.span
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            initial={{ opacity: 0 }}
                            key={isInteracting ? "scroll" : "interact"}
                            transition={{ duration: 0.14, ease: "easeOut" }}
                          >
                            {isInteracting ? "Scroll" : "Interact"}
                          </motion.span>
                        </AnimatePresence>
                      </motion.span>
                    </motion.button>
                  )}

                  <motion.button
                    aria-label="Scroll to documentation"
                    className={cn(
                      "flex items-center gap-1.5 rounded-full px-3.5 py-1.5",
                      "border-border/60 bg-background/90 text-foreground/90 border shadow-[0_8px_32px_rgba(0,0,0,0.2)] backdrop-blur-xl",
                      "text-xs font-medium transition-colors duration-200 active:scale-95",
                      "hover:bg-background hover:text-foreground dark:border-white/10 dark:bg-[#121212]/90"
                    )}
                    layout
                    onClick={handleScrollToDocs}
                    transition={mobileDockTransition}
                    type="button"
                  >
                    <motion.span
                      className="inline-flex shrink-0 items-center justify-center"
                      layout="position"
                      transition={mobileDockTransition}
                    >
                      Documentation
                    </motion.span>
                    <motion.span
                      className="inline-flex shrink-0 items-center justify-center"
                      layout="position"
                      transition={mobileDockTransition}
                    >
                      <ChevronDown className="text-muted-foreground size-3.5" />
                    </motion.span>
                  </motion.button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>,
          document.body
        )}

      {hasSource ? (
        <ComponentPageSourcePanel
          onClose={handleCloseSource}
          onLoadingChange={setIsSourceLoading}
          open={isSourceOpen}
          registryName={registryName}
          sourceUrl={sourceUrl}
        />
      ) : null}
    </div>
  );
}
