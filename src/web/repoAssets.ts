import path from "node:path";

const ALLOWED_ASSET_EXTENSIONS = new Set([
  ".avif",
  ".gif",
  ".jpeg",
  ".jpg",
  ".pdf",
  ".png",
  ".svg",
  ".webp"
]);

export function isAllowedRepoAssetPath(relativePath: string): boolean {
  if (!relativePath || relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    return false;
  }
  const segments = relativePath.split(/[\\/]/);
  return (
    !segments.some((segment) => !segment || segment.startsWith(".")) &&
    ALLOWED_ASSET_EXTENSIONS.has(path.extname(relativePath).toLowerCase())
  );
}
