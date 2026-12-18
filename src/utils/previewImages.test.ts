import { describe, expect, it } from "vitest";

import {
  getPreviewImageFromDisplayName,
  getPreviewImageUrl,
  isValidCardFormat,
  parseCardIdentifier
} from "@/utils/previewImages";

describe("previewImages", () => {
  it("constructs padded Limitless TCG preview image URLs", () => {
    expect(getPreviewImageUrl("SVI", "86")).toBe(
      "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_086_R_EN_LG.png"
    );
  });

  it("parses valid card display names", () => {
    expect(parseCardIdentifier("Gardevoir ex (SVI 86)")).toEqual({
      setCode: "SVI",
      cardNumber: "86"
    });
    expect(getPreviewImageFromDisplayName("Gardevoir ex (SVI 86)")).toBe(
      "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_086_R_EN_LG.png"
    );
  });

  it("validates supported and invalid card display formats", () => {
    const validCards = [
      "Munkidori (TWM 95)",
      "Ralts (SVI 84)",
      "Kirlia (SVI 85)",
      "Professor's Research (JTG 155)",
      "Iono (PAL 185)",
      "Psychic Energy (SVE 13)"
    ];

    for (const card of validCards) {
      expect(isValidCardFormat(card)).toBe(true);
      expect(getPreviewImageFromDisplayName(card)).not.toBeNull();
    }

    for (const invalidCard of ["Invalid Card Name", "Another Card (INVALID)"]) {
      expect(isValidCardFormat(invalidCard)).toBe(false);
      expect(getPreviewImageFromDisplayName(invalidCard)).toBeNull();
    }
  });
});
