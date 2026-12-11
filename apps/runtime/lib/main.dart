// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import 'package:material_ui/material_ui.dart';

import 'package:enterprise_ui_playground/launcher/launcher_app.dart';

/// Runs the flows on a phone or emulator (`flutter run`), with hot reload.
///
/// Opens a list of every flow; tap one to run it full screen. The website
/// uses `lib/main_embed.dart` instead.
void main() => runApp(const LauncherApp());
