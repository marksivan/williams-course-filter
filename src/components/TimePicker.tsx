import { Clock } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useTimeFormat } from "../context/TimeFormatContext";
import { parseDisplayTime } from "../lib/timeFormat";
import { timePickerOptions } from "../lib/timeOptions";

interface TimePickerProps {
  label: string;
  minutes: number;
  onChange: (minutes: number) => void;
  ariaLabel?: string;
}

const LIST_MAX_HEIGHT = 224;

export function TimePicker({ label, minutes, onChange, ariaLabel }: TimePickerProps) {
  const { format, formatTimeInput } = useTimeFormat();
  const inputId = useId();
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const [text, setText] = useState(() => formatTimeInput(minutes));
  const [open, setOpen] = useState(false);
  const [activeMinutes, setActiveMinutes] = useState(minutes);
  const [listStyle, setListStyle] = useState<CSSProperties>({});
  const options = timePickerOptions(minutes);
  const fieldName = ariaLabel ?? label;

  useEffect(() => {
    setText(formatTimeInput(minutes));
  }, [format, formatTimeInput, minutes]);

  useEffect(() => {
    if (!open) {
      return;
    }
    setActiveMinutes(minutes);
  }, [minutes, open]);

  useLayoutEffect(() => {
    if (!open) {
      return;
    }
    updateListPosition();
    scrollOptionIntoList(minutes);
    const frame = window.requestAnimationFrame(() => scrollOptionIntoList(minutes));
    return () => window.cancelAnimationFrame(frame);
  }, [minutes, open, format]);

  useEffect(() => {
    if (!open) {
      return;
    }

    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || listRef.current?.contains(target)) {
        return;
      }
      closeList();
    }

    function onReposition() {
      updateListPosition();
    }

    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open]);

  function updateListPosition() {
    const anchor = rootRef.current;
    if (!anchor) {
      return;
    }
    const rect = anchor.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < LIST_MAX_HEIGHT && rect.top > spaceBelow;
    setListStyle({
      position: "fixed",
      left: rect.left,
      width: rect.width,
      maxHeight: LIST_MAX_HEIGHT,
      top: openUp ? undefined : rect.bottom + 4,
      bottom: openUp ? window.innerHeight - rect.top + 4 : undefined,
    });
  }

  function scrollOptionIntoList(optionMinutes: number) {
    const list = listRef.current;
    const option = optionRefs.current.get(optionMinutes);
    if (!list || !option || list.clientHeight === 0) {
      return;
    }
    const nextTop = option.offsetTop - list.clientHeight / 2 + option.clientHeight / 2;
    list.scrollTop = Math.max(0, nextTop);
  }

  function commit(value: string) {
    const parsed = parseDisplayTime(value, format);
    if (parsed === null) {
      setText(formatTimeInput(minutes));
      return;
    }
    onChange(parsed);
    setText(formatTimeInput(parsed));
  }

  function closeList() {
    setOpen(false);
  }

  function openList() {
    updateListPosition();
    setActiveMinutes(minutes);
    setOpen(true);
  }

  function selectMinutes(next: number) {
    onChange(next);
    setText(formatTimeInput(next));
    setActiveMinutes(next);
    closeList();
    inputRef.current?.focus();
  }

  function moveActive(delta: number) {
    const currentIndex = Math.max(0, options.indexOf(activeMinutes));
    const nextIndex = Math.min(options.length - 1, Math.max(0, currentIndex + delta));
    const next = options[nextIndex];
    setActiveMinutes(next);
    scrollOptionIntoList(next);
  }

  function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        openList();
        return;
      }
      moveActive(1);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openList();
        return;
      }
      moveActive(-1);
      return;
    }
    if (event.key === "Home" && open) {
      event.preventDefault();
      setActiveMinutes(options[0]);
      scrollOptionIntoList(options[0]);
      return;
    }
    if (event.key === "End" && open) {
      event.preventDefault();
      const last = options[options.length - 1];
      setActiveMinutes(last);
      scrollOptionIntoList(last);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (open) {
        selectMinutes(activeMinutes);
        return;
      }
      commit(text);
      return;
    }
    if (event.key === "Escape" && open) {
      event.preventDefault();
      closeList();
      setText(formatTimeInput(minutes));
    }
  }

  return (
    <div className="block text-sm">
      <label htmlFor={inputId} className="mb-1.5 block font-medium text-ink">
        {label}
      </label>
      <div ref={rootRef} className="relative">
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          aria-label={fieldName}
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="none"
          aria-activedescendant={open ? `${listId}-${activeMinutes}` : undefined}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onBlur={(event) => {
            const next = event.relatedTarget as Node | null;
            if (listRef.current?.contains(next)) {
              return;
            }
            commit(event.target.value);
            if (!rootRef.current?.contains(next)) {
              closeList();
            }
          }}
          onKeyDown={onInputKeyDown}
          className="w-full rounded-lg border border-line bg-card py-1.5 pl-2 pr-9 text-ink"
        />
        <button
          type="button"
          aria-label={`Choose ${fieldName.toLowerCase()}`}
          aria-expanded={open}
          aria-controls={listId}
          className="absolute inset-y-0 right-0 flex w-8 items-center justify-center rounded-r-lg text-muted hover:text-ink"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            if (open) {
              closeList();
              return;
            }
            openList();
            inputRef.current?.focus();
          }}
        >
          <Clock className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {open &&
        createPortal(
          <div
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={`${fieldName} options`}
            style={listStyle}
            className="z-40 overflow-y-auto rounded-lg border border-line bg-card py-1 shadow-sm"
          >
            {options.map((option) => {
              const selected = option === minutes;
              const active = option === activeMinutes;
              return (
                <button
                  key={option}
                  id={`${listId}-${option}`}
                  ref={(node) => {
                    if (node) {
                      optionRefs.current.set(option, node);
                    } else {
                      optionRefs.current.delete(option);
                    }
                  }}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`flex min-h-9 w-full items-center px-2.5 text-left text-sm ${
                    selected || active
                      ? "bg-williams-light text-williams-text"
                      : "text-ink hover:bg-page"
                  }`}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActiveMinutes(option)}
                  onClick={() => selectMinutes(option)}
                >
                  {formatTimeInput(option)}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}
