export const CDN_BASE = "https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images";

export function cdnUrl(path: string) {
  // Convert "https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/opt/Casa1.webp" → absolute CDN URL
  const filename = path.replace(/^\/images\//, "");
  return `${CDN_BASE}/${encodeURIComponent(filename)}`;
}
