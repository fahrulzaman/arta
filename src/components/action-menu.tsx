"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Ellipsis } from "lucide-react";

// Hydration-safe "is client" signal: false on the server and first client
// render, true once hydrated. Avoids setState inside an effect.
const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export interface ActionMenuItem {
  /** Label yang tampil di dropdown. */
  label: string;
  /** Ikon opsional dari lucide-react. */
  icon?: typeof Ellipsis;
  /** Handler saat item dipilih. */
  onSelect: () => void;
  /** Tampilkan sebagai aksi destruktif (coral). */
  danger?: boolean;
  /** Nonaktifkan item (mis. saat proses berjalan). */
  disabled?: boolean;
}

export function ActionMenu({
  items,
  label = "Aksi lainnya",
  align = "end",
  trigger,
}: {
  items: ActionMenuItem[];
  label?: string;
  align?: "start" | "end";
  trigger?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot
  );
  const [position, setPosition] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);

  const updatePosition = useCallback(() => {
    const button = buttonRef.current;
    const menu = menuRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const menuWidth = menu?.offsetWidth ?? 200;
    const menuHeight = menu?.offsetHeight ?? items.length * 36 + 12;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const margin = 8;
    const bottomInset = viewportWidth < 768 ? 72 : margin;

    let left = align === "end" ? rect.right - menuWidth : rect.left;
    left = Math.max(margin, Math.min(left, viewportWidth - menuWidth - margin));

    const spaceBelow = viewportHeight - bottomInset - (rect.bottom + 6);
    const spaceAbove = rect.top - 6 - margin;
    const top =
      spaceBelow < menuHeight && spaceAbove >= menuHeight
        ? rect.top - 6 - menuHeight
        : Math.max(
            margin,
            Math.min(rect.bottom + 6, viewportHeight - menuHeight - bottomInset)
          );

    setPosition({ top, left });
  }, [align, items.length]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (
        buttonRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      close();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        close();
        buttonRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, close]);

  if (items.length === 0) return null;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(event) => {
          // Stop the toggle click from bubbling into a clickable parent row
          // (row click opens edit). The outside-close listener is on
          // `mousedown`, so the toggle itself is never "outside".
          event.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={
          trigger
            ? undefined
            : "flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
        }
      >
        {trigger ?? <Ellipsis className="h-4 w-4 stroke-[1.5]" />}
      </button>

      {open &&
        mounted &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{ top: position.top, left: position.left }}
            className="flip-modal fixed z-[60] min-w-48 overflow-hidden !rounded-xl p-1.5"
            onClick={(event) => event.stopPropagation()}
          >
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  onClick={(event) => {
                    event.stopPropagation();
                    if (item.disabled) return;
                    close();
                    item.onSelect();
                  }}
                  className={`flex w-full cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                    item.danger
                      ? "text-coral-dark hover:bg-coral/10 dark:text-coral-light"
                      : "text-foreground hover:bg-surface-muted"
                  }`}
                >
                  {Icon && <Icon className="h-4 w-4 shrink-0 stroke-[1.5]" />}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}
