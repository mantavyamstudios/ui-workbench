// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * One display name → every other name. "Adding to Cart & Bag" becomes:
 *   slug   adding-to-cart-and-bag      (URL)
 *   folder adding_to_cart_and_bag      (Dart file_names rule)
 *   class  AddingToCartAndBagFlow      (the flow's first screen)
 */
export function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replaceAll(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replaceAll("&", " and ")
    .replaceAll("+", " plus ")
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "");
}

export const folderFromSlug = (slug: string) => slug.replaceAll("-", "_");
export const slugFromFolder = (folder: string) => folder.replaceAll("_", "-");

export function classFromFolder(folder: string): string {
  return `${folder
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("")}Flow`;
}

/** Folder names: lowercase words joined by `_`, starting with a letter. */
export const FOLDER_RE = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;

/** Why `name` can't become a folder, or undefined when it can. */
export function nameProblem(name: string): string | undefined {
  const slug = slugify(name);
  if (!slug) {
    return "Use at least one letter or digit.";
  }
  if (!FOLDER_RE.test(folderFromSlug(slug))) {
    return "Start the name with a letter.";
  }
  return undefined;
}
