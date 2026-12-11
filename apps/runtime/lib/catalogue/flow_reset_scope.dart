// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import 'package:flutter/widgets.dart';

/// Lets a flow restart itself from its first screen, e.g. a "Done" button on
/// the last screen: `FlowResetScope.maybeOf(context)?.reset()`.
///
/// Provided by the site embed and by the launcher.
class FlowResetScope extends InheritedWidget {
  const FlowResetScope({super.key, required this.reset, required super.child});

  final VoidCallback reset;

  static FlowResetScope? maybeOf(BuildContext context) {
    return context.dependOnInheritedWidgetOfExactType<FlowResetScope>();
  }

  @override
  bool updateShouldNotify(FlowResetScope oldWidget) => reset != oldWidget.reset;
}
