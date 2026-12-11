// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * Reference sources: optional add-ons that help pick a design to build.
 *
 * Each source is a folder `tools/references/sources/<id>/` with an
 * `index.mts` whose default export is a ReferenceSource. `bun run flow:new`
 * lists every folder it finds; delete a folder to remove that source.
 * "Paste a link" and "No reference" are always available.
 */
export interface ReferencePick {
  app?: string;
  /** One-sentence description taken from the reference page, if it has one (the user can edit it). */
  description?: string;
  /** Category name the source suggests (the user can change it). */
  category?: string;
  source: string;
  /** Flow name the source suggests (the user can change it). */
  title?: string;
  url: string;
}

export interface ReferenceSource {
  /** Explains in one line what choosing it does. */
  hint: string;
  id: string;
  label: string;
  /**
   * Interactive pick. Returns null when the user backs out or the source
   * can't be read; `flow:new` then falls back to "Paste a link".
   */
  pick: () => Promise<ReferencePick | null>;
  /** Self-test for `bun run ref:check <id>`: throws with the step that broke. */
  selfCheck?: () => Promise<string>;
}
