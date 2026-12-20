export function exportDeckToClipboard(deckList: string): Promise<void> {
  if (typeof navigator === "undefined" || !navigator.clipboard) {
    return Promise.reject(new Error("Clipboard API is not available"));
  }

  return navigator.clipboard.writeText(deckList);
}
