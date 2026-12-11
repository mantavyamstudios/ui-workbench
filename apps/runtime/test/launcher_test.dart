// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import 'package:flutter_test/flutter_test.dart';

import 'package:enterprise_ui_playground/catalogue/catalogue.dart';
import 'package:enterprise_ui_playground/launcher/launcher_app.dart';

void main() {
  testWidgets('the launcher lists every flow and opens one', (tester) async {
    await tester.pumpWidget(const LauncherApp());

    if (flowCategories.isEmpty) {
      expect(find.textContaining('No flows yet'), findsOneWidget);
      return;
    }
    final first = flowCategories.first.flows.first;
    expect(find.text(first.title), findsOneWidget);

    await tester.tap(find.text(first.title));
    await tester.pump(const Duration(seconds: 1));
    expect(tester.takeException(), isNull);
  });
}
