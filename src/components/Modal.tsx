"use client";

import { type ReactNode, useEffect, useId } from "react";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl";
  showCloseButton?: boolean;
  closeOnOverlayClick?: boolean;
}

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = "lg",
  showCloseButton = true,
  closeOnOverlayClick = true
}: ModalProps) {
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const maxWidthClasses = {
    sm: "max-w-sm",
    md: "max-w-md",
    lg: "max-w-2xl",
    xl: "max-w-4xl",
    "2xl": "max-w-6xl"
  };

  return (
    <dialog
      open
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 m-0 h-full w-full max-h-none max-w-none border-0 bg-transparent flex items-center justify-center p-4 z-50 overscroll-none"
    >
      {closeOnOverlayClick ? (
        <button
          type="button"
          aria-label="Close modal"
          tabIndex={-1}
          onClick={onClose}
          className="fixed inset-0 bg-black/50 cursor-default"
        />
      ) : (
        <div aria-hidden="true" className="fixed inset-0 bg-black/50" />
      )}
      <div
        className={`relative z-10 bg-white rounded-lg w-full ${maxWidthClasses[maxWidth]} max-h-[90vh] flex flex-col shadow-xl`}
      >
        {/* Fixed Header */}
        <div className="flex justify-between items-center p-6 border-b border-gray-200 shrink-0">
          <h2 id={titleId} className="text-xl font-semibold text-gray-900">
            {title}
          </h2>
          {showCloseButton && (
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors p-1"
              aria-label="Close modal"
              type="button"
            >
              {/* move to icons */}
              <svg
                className="w-6 h-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <title>Close</title>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-6">
          {children}
        </div>
      </div>
    </dialog>
  );
}
