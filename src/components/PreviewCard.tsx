"use client";

import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import type { ReactNode } from "react";

import { PreviewImage } from "./PreviewImage";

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
  if (!imageUrl) {
    return <span className="cursor-default">{children}</span>;
  }

  return (
    <BaseTooltip.Root disableHoverablePopup>
      <BaseTooltip.Trigger delay={300} className="cursor-help text-left">
        {children}
      </BaseTooltip.Trigger>
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner
          side="right"
          sideOffset={10}
          collisionPadding={12}
          className="z-50 pointer-events-none"
        >
          <BaseTooltip.Popup className="bg-white border border-gray-300 rounded-lg shadow-lg p-2">
            <PreviewImage imageUrl={imageUrl} cardName={cardName} />
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}
