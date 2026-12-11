// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:enterprise_ui_playground/catalogue/catalogue.dart';
import 'package:enterprise_ui_playground/embed/embed_app.dart';

void main() {
  testWidgets('an unknown flow shows a message instead of failing', (
    tester,
  ) async {
    final controller = EmbedController(flowSlug: 'nope', subFlowSlug: 'nope');
    await tester.pumpWidget(EmbedApp(controller: controller));
    expect(
      find.textContaining(
        flowCategories.isEmpty ? 'No flows yet' : 'not in this Flutter build',
      ),
      findsOneWidget,
    );
  });

  testWidgets('the first flow opens and resets', (tester) async {
    final first = firstFlow();
    if (first == null) return; // No flows yet.
    final controller = EmbedController(
      flowSlug: first.category,
      subFlowSlug: first.flow,
    );
    await tester.pumpWidget(EmbedApp(controller: controller));
    await tester.pump(const Duration(seconds: 1));
    expect(tester.takeException(), isNull);

    controller.reset();
    await tester.pump(const Duration(seconds: 1));
    expect(controller.resetTick, 1);
    expect(tester.takeException(), isNull);
  });

  test('host messages parse device and theme', () {
    expect(parseEmbedDevice('tablet'), EmbedDevice.tablet);
    expect(parseEmbedDevice('bogus'), EmbedDevice.mobile);
    expect(parseEmbedBrightness('dark'), Brightness.dark);
    expect(parseSafeArea('10', null), const EdgeInsets.only(top: 10));
    expect(parseSafeArea(null, null), isNull);
  });
}
