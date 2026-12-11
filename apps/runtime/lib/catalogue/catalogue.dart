// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import 'package:flutter/widgets.dart';

import 'package:enterprise_ui_playground/flows/flows.g.dart';

/// One flow: a folder `lib/flows/<category>/<flow>/` with a `flow.yaml` and a
/// `flow.dart` that defines the flow's first screen.
///
/// Entries are generated into `lib/flows/flows.g.dart` by `bun run flows:sync`
/// (it also runs on `bun install`, `bun run dev`, `flow:new` and every commit).
class FlowEntry {
  const FlowEntry({
    required this.slug,
    required this.title,
    required this.builder,
    this.draft = false,
  });

  /// URL segment, from the folder name: `logging_in` → `logging-in`.
  final String slug;

  /// Display name, from `flow.yaml`.
  final String title;

  /// Builds the flow's first screen.
  final WidgetBuilder builder;

  /// Drafts run locally (launcher, `bun run dev`) but are not deployed.
  final bool draft;
}

/// One category: a folder `lib/flows/<category>/` with a `category.yaml`.
class FlowCategory {
  const FlowCategory({
    required this.slug,
    required this.title,
    required this.flows,
  });

  final String slug;
  final String title;
  final List<FlowEntry> flows;
}

/// Every category that has at least one flow, in display order.
List<FlowCategory> get flowCategories => kFlowCategories;

FlowEntry? findFlow(String categorySlug, String flowSlug) {
  for (final category in kFlowCategories) {
    if (category.slug != categorySlug) continue;
    for (final flow in category.flows) {
      if (flow.slug == flowSlug) return flow;
    }
  }
  return null;
}

/// The first flow in display order, or null when none exist yet.
({String category, String flow})? firstFlow() {
  for (final category in kFlowCategories) {
    if (category.flows.isNotEmpty) {
      return (category: category.slug, flow: category.flows.first.slug);
    }
  }
  return null;
}
