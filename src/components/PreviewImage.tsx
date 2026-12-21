"use client";
import { useState } from "react";

interface PreviewImageProps {
  imageUrl: string;
  cardName: string;
}

export function PreviewImage({ imageUrl, cardName }: PreviewImageProps) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);

  return (
    <div className="w-64">
      {!imageLoaded && !imageError && (
        <div className="w-64 aspect-[2.5/3.5] max-h-[calc(100dvh-5rem)] bg-gray-100 rounded flex items-center justify-center">
          <div className="text-gray-500 text-sm">Loading...</div>
        </div>
      )}

      {imageError && (
        <div className="w-64 aspect-[2.5/3.5] max-h-[calc(100dvh-5rem)] bg-gray-100 rounded flex flex-col items-center justify-center">
          <div className="text-gray-500 text-sm text-center mb-2">
            Image not available
          </div>
          <div className="text-gray-400 text-xs text-center px-2">
            {cardName}
          </div>
        </div>
      )}

      <img
        src={imageUrl}
        alt={cardName}
        className={`w-64 max-h-[calc(100dvh-5rem)] h-auto object-contain rounded ${imageLoaded ? "block" : "hidden"}`}
        onLoad={() => {
          setImageLoaded(true);
          setImageError(false);
        }}
        onError={() => {
          setImageError(true);
          setImageLoaded(false);
        }}
      />

      {imageLoaded && (
        <div className="mt-2 text-xs text-gray-600 text-center">{cardName}</div>
      )}
    </div>
  );
}
