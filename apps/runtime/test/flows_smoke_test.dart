// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:enterprise_ui_playground/catalogue/catalogue.dart';
import 'package:enterprise_ui_playground/catalogue/flow_reset_scope.dart';

/// Every flow in lib/flows must build its first screen at phone size without
/// errors (overflow included). New flows are covered automatically: this
/// reads the same generated list as the app and the site.
void main() {
  final flows = [
    for (final category in flowCategories)
      for (final flow in category.flows) (category: category, flow: flow),
  ];

  test('flow list is readable', () {
    for (final (:category, :flow) in flows) {
      expect(flow.slug, isNotEmpty, reason: category.slug);
      expect(flow.title, isNotEmpty, reason: '${category.slug}/${flow.slug}');
    }
  });

  for (final (:category, :flow) in flows) {
    testWidgets('${category.slug}/${flow.slug} builds on a phone', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(384, 824);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);

      await tester.pumpWidget(
        MaterialApp(
          home: FlowResetScope(
            reset: () {},
            child: Builder(builder: flow.builder),
          ),
        ),
      );
      // Let entrance animations and timers settle, without waiting forever
      // on endless ones (loaders, carousels).
      await tester.pump(const Duration(seconds: 2));

      expect(tester.takeException(), isNull);
    });
  }
}
