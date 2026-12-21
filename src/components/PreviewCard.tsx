"use client";

import type { ReactNode } from "react";

import { useTooltip } from "../hooks/useTooltip";
import {
  getPreviewImageFromDisplayName,
  isValidCardFormat
} from "../utils/previewImages";
import { PreviewImage } from "./PreviewImage";
import { Tooltip } from "./Tooltip";

interface PreviewCardProps {
  cardName: string;
  children: ReactNode;
}

export function PreviewCard({ cardName, children }: PreviewCardProps) {
  const imageUrl = getPreviewImageFromDisplayName(cardName);
  const hasValidFormat = isValidCardFormat(cardName);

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

  const shouldShowTooltip = Boolean(imageUrl && hasValidFormat);

  return (
    <>
      <div className="h-full items-center">
        <span
          ref={shouldShowTooltip ? triggerRef : undefined}
          onMouseEnter={shouldShowTooltip ? handleMouseEnter : undefined}
          onMouseLeave={shouldShowTooltip ? handleMouseLeave : undefined}
          className={hasValidFormat ? "cursor-help" : "cursor-default"}
        >
          {children}
        </span>
      </div>

      {shouldShowTooltip && imageUrl && (
        <Tooltip isVisible={isVisible} position={position}>
          <PreviewImage imageUrl={imageUrl} cardName={cardName} />
        </Tooltip>
      )}
    </>
  );
}
