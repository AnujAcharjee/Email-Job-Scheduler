"use client";

import React, { useRef, useEffect, useState, useCallback } from "react";
import {
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  List,
  ListOrdered,
  Outdent,
  Indent,
  Quote,
  Link2,
  ChevronsUpDown,
  X,
  Check,
} from "lucide-react";

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: string;
  className?: string;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Type Your Reply...",
  minHeight = "130px",
  className = "",
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const savedSelectionRef = useRef<Range | null>(null);

  // Popover menus state
  const [showHeadingsMenu, setShowHeadingsMenu] = useState(false);
  const [showAlignMenu, setShowAlignMenu] = useState(false);
  const [showLinkPopover, setShowLinkPopover] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkText, setLinkText] = useState("");
  const [currentAlign, setCurrentAlign] = useState<"left" | "center" | "right">("left");

  // Keep internal editor in sync with external value
  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== value) {
      editorRef.current.innerHTML = value || "";
    }
  }, [value]);

  // Save current cursor / selection range
  const saveSelection = useCallback(() => {
    if (typeof window === "undefined") return;
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedSelectionRef.current = sel.getRangeAt(0).cloneRange();
    }
  }, []);

  // Restore saved selection
  const restoreSelection = useCallback(() => {
    if (typeof window === "undefined" || !savedSelectionRef.current) return;
    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(savedSelectionRef.current);
    }
  }, []);

  const exec = (command: string, val: string | undefined = undefined) => {
    if (editorRef.current) {
      editorRef.current.focus();
    }
    restoreSelection();
    document.execCommand(command, false, val);
    saveSelection();
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  };

  const handleInput = () => {
    saveSelection();
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  };

  const setFormatBlock = (tag: string) => {
    if (editorRef.current) {
      editorRef.current.focus();
    }
    restoreSelection();
    // Try both with brackets and without for cross-browser compatibility
    const success = document.execCommand("formatBlock", false, `<${tag}>`);
    if (!success) {
      document.execCommand("formatBlock", false, tag);
    }
    saveSelection();
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
    setShowHeadingsMenu(false);
  };

  const setAlignment = (align: "left" | "center" | "right") => {
    if (align === "left") exec("justifyLeft");
    else if (align === "center") exec("justifyCenter");
    else if (align === "right") exec("justifyRight");
    setCurrentAlign(align);
    setShowAlignMenu(false);
  };

  // Open inline link popover without native browser prompt
  const openLinkPopover = () => {
    saveSelection();
    const sel = window.getSelection();
    const selectedText = sel ? sel.toString() : "";
    setLinkText(selectedText);
    setLinkUrl("");
    setShowLinkPopover(true);
    setShowHeadingsMenu(false);
    setShowAlignMenu(false);
  };

  const applyLink = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!linkUrl.trim()) {
      setShowLinkPopover(false);
      return;
    }

    let url = linkUrl.trim();
    if (!/^https?:\/\//i.test(url) && !url.startsWith("mailto:")) {
      url = `https://${url}`;
    }

    restoreSelection();

    if (linkText && (!savedSelectionRef.current || savedSelectionRef.current.collapsed)) {
      // Insert link with custom text if cursor was collapsed
      const anchorHtml = `<a href="${url}" target="_blank" rel="noopener noreferrer">${linkText}</a>`;
      document.execCommand("insertHTML", false, anchorHtml);
    } else {
      // Wrap existing selection with hyperlink
      exec("createLink", url);
    }

    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }

    setShowLinkPopover(false);
    setLinkUrl("");
    setLinkText("");
  };

  return (
    <div className={`rounded-2xl bg-gray-50/70 border border-gray-100/90 p-4 flex flex-col justify-between space-y-4 relative ${className}`}>
      {/* Editable Surface with Placeholder */}
      <div
        ref={editorRef}
        contentEditable
        onInput={handleInput}
        onKeyUp={saveSelection}
        onMouseUp={saveSelection}
        onFocus={saveSelection}
        style={{ minHeight }}
        data-placeholder={placeholder}
        className="rich-text-content w-full text-xs text-gray-800 focus:outline-none leading-relaxed empty:before:content-[attr(data-placeholder)] empty:before:text-gray-400 empty:before:pointer-events-none"
      />

      {/* Pill Toolbar - Matches uploaded Figma Screenshot */}
      <div className="relative inline-flex items-center self-start bg-white rounded-full border border-gray-200/80 shadow-xs px-2 py-1 text-gray-500 space-x-1 select-none">
        {/* Undo */}
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec("undo");
          }}
          className="p-1 rounded-full hover:bg-gray-100 hover:text-gray-900 transition cursor-pointer"
          title="Undo"
          aria-label="Undo"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>

        {/* Redo */}
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec("redo");
          }}
          className="p-1 rounded-full hover:bg-gray-100 hover:text-gray-900 transition cursor-pointer"
          title="Redo"
          aria-label="Redo"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>

        {/* Divider */}
        <div className="h-3.5 w-px bg-gray-200 mx-0.5" />

        {/* Font Style / Heading (TT) */}
        <div className="relative">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              saveSelection();
              setShowHeadingsMenu(!showHeadingsMenu);
              setShowAlignMenu(false);
              setShowLinkPopover(false);
            }}
            className="flex items-center space-x-0.5 px-1.5 py-0.5 rounded-full hover:bg-gray-100 hover:text-gray-900 transition cursor-pointer text-xs font-semibold"
            title="Headings & Paragraph (H1, H2, H3, Normal)"
          >
            <span className="font-serif font-bold text-[11px] tracking-tight">TT</span>
            <ChevronsUpDown className="w-2.5 h-2.5 text-gray-400" />
          </button>

          {showHeadingsMenu && (
            <div className="absolute left-0 bottom-full mb-2 w-36 bg-white rounded-xl shadow-xl border border-gray-100 py-1.5 z-50 text-xs animate-in fade-in zoom-in-95 duration-100">
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setFormatBlock("p");
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-emerald-50 text-gray-700 cursor-pointer"
              >
                Normal (P)
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setFormatBlock("h1");
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-emerald-50 text-gray-900 font-bold text-sm cursor-pointer"
              >
                Heading 1 (H1)
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setFormatBlock("h2");
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-emerald-50 text-gray-800 font-semibold cursor-pointer"
              >
                Heading 2 (H2)
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setFormatBlock("h3");
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-emerald-50 text-gray-800 font-medium cursor-pointer"
              >
                Heading 3 (H3)
              </button>
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="h-3.5 w-px bg-gray-200 mx-0.5" />

        {/* Bold */}
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec("bold");
          }}
          className="p-1 rounded-full hover:bg-gray-100 hover:text-gray-900 transition cursor-pointer"
          title="Bold (Ctrl+B)"
          aria-label="Bold"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>

        {/* Italic */}
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec("italic");
          }}
          className="p-1 rounded-full hover:bg-gray-100 hover:text-gray-900 transition cursor-pointer"
          title="Italic (Ctrl+I)"
          aria-label="Italic"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>

        {/* Underline */}
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec("underline");
          }}
          className="p-1 rounded-full hover:bg-gray-100 hover:text-gray-900 transition cursor-pointer"
          title="Underline (Ctrl+U)"
          aria-label="Underline"
        >
          <Underline className="w-3.5 h-3.5" />
        </button>

        {/* Divider */}
        <div className="h-3.5 w-px bg-gray-200 mx-0.5" />

        {/* Alignment */}
        <div className="relative">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              saveSelection();
              setShowAlignMenu(!showAlignMenu);
              setShowHeadingsMenu(false);
              setShowLinkPopover(false);
            }}
            className="flex items-center space-x-0.5 p-1 rounded-full hover:bg-gray-100 hover:text-gray-900 transition cursor-pointer"
            title="Text Alignment"
          >
            {currentAlign === "center" ? (
              <AlignCenter className="w-3.5 h-3.5" />
            ) : currentAlign === "right" ? (
              <AlignRight className="w-3.5 h-3.5" />
            ) : (
              <AlignLeft className="w-3.5 h-3.5" />
            )}
            <ChevronsUpDown className="w-2.5 h-2.5 text-gray-400" />
          </button>

          {showAlignMenu && (
            <div className="absolute left-0 bottom-full mb-2 w-28 bg-white rounded-xl shadow-xl border border-gray-100 py-1.5 z-50 text-xs animate-in fade-in zoom-in-95 duration-100">
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setAlignment("left");
                }}
                className="w-full flex items-center space-x-2 px-3 py-1.5 hover:bg-emerald-50 text-gray-700 cursor-pointer"
              >
                <AlignLeft className="w-3.5 h-3.5" />
                <span>Left</span>
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setAlignment("center");
                }}
                className="w-full flex items-center space-x-2 px-3 py-1.5 hover:bg-emerald-50 text-gray-700 cursor-pointer"
              >
                <AlignCenter className="w-3.5 h-3.5" />
                <span>Center</span>
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setAlignment("right");
                }}
                className="w-full flex items-center space-x-2 px-3 py-1.5 hover:bg-emerald-50 text-gray-700 cursor-pointer"
              >
                <AlignRight className="w-3.5 h-3.5" />
                <span>Right</span>
              </button>
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="h-3.5 w-px bg-gray-200 mx-0.5" />

        {/* Numbered List */}
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec("insertOrderedList");
          }}
          className="p-1 rounded-full hover:bg-gray-100 hover:text-gray-900 transition cursor-pointer"
          title="Numbered List"
          aria-label="Numbered List"
        >
          <ListOrdered className="w-3.5 h-3.5" />
        </button>

        {/* Bulleted List */}
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec("insertUnorderedList");
          }}
          className="p-1 rounded-full hover:bg-gray-100 hover:text-gray-900 transition cursor-pointer"
          title="Bulleted List"
          aria-label="Bulleted List"
        >
          <List className="w-3.5 h-3.5" />
        </button>

        {/* Outdent / Indent */}
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec("outdent");
          }}
          className="p-1 rounded-full hover:bg-gray-100 hover:text-gray-900 transition cursor-pointer"
          title="Decrease Indent"
          aria-label="Decrease Indent"
        >
          <Outdent className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec("indent");
          }}
          className="p-1 rounded-full hover:bg-gray-100 hover:text-gray-900 transition cursor-pointer"
          title="Increase Indent"
          aria-label="Increase Indent"
        >
          <Indent className="w-3.5 h-3.5" />
        </button>

        {/* Quote (" icon): Formats block into quote */}
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            setFormatBlock("blockquote");
          }}
          className="p-1 rounded-full hover:bg-gray-100 hover:text-gray-900 transition cursor-pointer"
          title="Quote Block (Blockquote)"
          aria-label="Quote Block"
        >
          <Quote className="w-3.5 h-3.5" />
        </button>

        {/* Link: Opens custom inline popover (no browser alert!) */}
        <div className="relative">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              if (showLinkPopover) {
                setShowLinkPopover(false);
              } else {
                openLinkPopover();
              }
            }}
            className="p-1 rounded-full hover:bg-gray-100 hover:text-gray-900 transition cursor-pointer"
            title="Insert Link"
            aria-label="Insert Link"
          >
            <Link2 className="w-3.5 h-3.5" />
          </button>

          {/* Inline Link Popover */}
          {showLinkPopover && (
            <div className="absolute left-0 bottom-full mb-2 w-72 bg-white rounded-xl shadow-xl border border-gray-100 p-3 z-50 text-xs animate-in fade-in zoom-in-95 duration-100">
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-gray-900 text-xs">Insert Hyperlink</span>
                <button
                  type="button"
                  onClick={() => setShowLinkPopover(false)}
                  className="text-gray-400 hover:text-gray-600 p-0.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-2">
                <div>
                  <label className="text-[10px] text-gray-500 uppercase tracking-wider font-semibold block mb-0.5">
                    URL Link
                  </label>
                  <input
                    type="url"
                    autoFocus
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        applyLink();
                      }
                    }}
                    placeholder="https://example.com"
                    className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {!savedSelectionRef.current || savedSelectionRef.current.collapsed ? (
                  <div>
                    <label className="text-[10px] text-gray-500 uppercase tracking-wider font-semibold block mb-0.5">
                      Display Text (Optional)
                    </label>
                    <input
                      type="text"
                      value={linkText}
                      onChange={(e) => setLinkText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          applyLink();
                        }
                      }}
                      placeholder="Click here"
                      className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                ) : null}

                <div className="flex justify-end space-x-1.5 pt-1 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setShowLinkPopover(false)}
                    className="px-2.5 py-1 rounded-lg text-gray-500 hover:text-gray-700 hover:bg-gray-100 text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={applyLink}
                    className="inline-flex items-center space-x-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs cursor-pointer shadow-xs transition"
                  >
                    <Check className="w-3 h-3" />
                    <span>Apply Link</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="h-3.5 w-px bg-gray-200 mx-0.5" />

        {/* Strikethrough */}
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec("strikeThrough");
          }}
          className="p-1 rounded-full hover:bg-gray-100 hover:text-gray-900 transition cursor-pointer"
          title="Strikethrough"
          aria-label="Strikethrough"
        >
          <Strikethrough className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}