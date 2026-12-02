"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";

/**
 * Tooltip melayang di sebelah kanan ikon saat sidebar berada dalam mode ringkas (icon rail).
 * Mengadaptasi pola aksesibel SOP Maker v2.0.0 tanpa membebani DOM per-item.
 */
export function SidebarTooltip({
  sidebarRef,
  enabled,
}: {
  sidebarRef: RefObject<HTMLElement | null>;
  enabled: boolean;
}) {
  const [tip, setTip] = useState<{ label: string; left: number; top: number } | null>(null);
  const tipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sidebar = sidebarRef.current;
    if (!enabled || !sidebar) {
      return;
    }

    let hovered: HTMLElement | null = null;
    let focused: HTMLElement | null = null;
    let visible = false;
    let timer: number | undefined;

    const itemAt = (target: EventTarget | null) => {
      const el = target instanceof Element ? target.closest<HTMLElement>("[data-rail-tooltip]") : null;
      return el && sidebar.contains(el) ? el : null;
    };

    const update = () => {
      window.clearTimeout(timer);
      const item = hovered ?? focused;
      if (!item) {
        visible = false;
        setTip(null);
        return;
      }
      const show = () => {
        const rect = item.getBoundingClientRect();
        const label = item.dataset.railTooltip;
        if (!label || rect.width === 0) return;
        const center = rect.top + rect.height / 2;
        const scrollArea = item.closest(".sidebar-scroll")?.getBoundingClientRect();
        if (scrollArea && (center < scrollArea.top || center > scrollArea.bottom)) {
          visible = false;
          setTip(null);
          return;
        }
        visible = true;
        setTip({
          label,
          left: rect.right,
          top: Math.max(20, Math.min(window.innerHeight - 20, center)),
        });
      };
      if (item === focused || visible) show();
      else timer = window.setTimeout(show, 180);
    };

    const dismiss = () => {
      hovered = null;
      focused = null;
      update();
    };

    const onPointerOver = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const item = itemAt(e.target);
      if (!item || item === hovered) return;
      hovered = item;
      update();
    };

    const onPointerOut = (e: PointerEvent) => {
      if (!hovered) return;
      const next = itemAt(e.relatedTarget);
      if (next === hovered) return;
      hovered = next;
      update();
    };

    const onFocusIn = (e: FocusEvent) => {
      const item = itemAt(e.target);
      if (!item?.matches(":focus-visible")) return;
      hovered = null;
      focused = item;
      update();
    };

    const onFocusOut = (e: FocusEvent) => {
      if (e.target !== focused) return;
      focused = null;
      update();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };

    sidebar.addEventListener("pointerover", onPointerOver);
    sidebar.addEventListener("pointerout", onPointerOut);
    sidebar.addEventListener("focusin", onFocusIn);
    sidebar.addEventListener("focusout", onFocusOut);
    sidebar.addEventListener("click", dismiss);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);

    return () => {
      window.clearTimeout(timer);
      sidebar.removeEventListener("pointerover", onPointerOver);
      sidebar.removeEventListener("pointerout", onPointerOut);
      sidebar.removeEventListener("focusin", onFocusIn);
      sidebar.removeEventListener("focusout", onFocusOut);
      sidebar.removeEventListener("click", dismiss);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
    };
  }, [enabled, sidebarRef]);

  if (!enabled || !tip || typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={tipRef}
      className="sidebar-rail-tooltip"
      aria-hidden="true"
      style={{ left: tip.left, top: tip.top }}
    >
      <span>{tip.label}</span>
    </div>,
    document.body,
  );
}
