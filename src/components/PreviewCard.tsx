"use client";

import type { ReactNode } from "react";

import { useTooltip } from "../hooks/useTooltip";
import { PreviewImage } from "./PreviewImage";
import { Tooltip } from "./Tooltip";

interface PreviewCardProps {
  cardName: string;
  imageUrl: string | null;
  children: ReactNode;
}

export function PreviewCard({
  cardName,
  imageUrl,
  children
}: PreviewCardProps) {
  const {
    isVisible,
    position,
    triggerRef,
    handleMouseEnter,
    handleMouseLeave
  } = useTooltip<HTMLSpanElement>({
    delay: 300,
    offset: 10,
    tooltipWidth: 250,
    tooltipHeight: 350
  });

  return (
    <>
      <div className="h-full items-center">
        <span
          ref={imageUrl ? triggerRef : undefined}
          onMouseEnter={imageUrl ? handleMouseEnter : undefined}
          onMouseLeave={imageUrl ? handleMouseLeave : undefined}
          className={imageUrl ? "cursor-help" : "cursor-default"}
        >
          {children}
        </span>
      </div>

      {imageUrl && (
        <Tooltip isVisible={isVisible} position={position}>
          <PreviewImage imageUrl={imageUrl} cardName={cardName} />
        </Tooltip>
      )}
    </>
  );
}
