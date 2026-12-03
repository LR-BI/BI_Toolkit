// Copy text to the clipboard (Canon buttons with @flashesCopied show "Copied" themselves)
export function copyText(text) {
  if (navigator.clipboard) return navigator.clipboard.writeText(text);
  return Promise.resolve();
}
