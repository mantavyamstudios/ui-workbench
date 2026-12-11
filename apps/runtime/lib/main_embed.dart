// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import 'package:material_ui/material_ui.dart';
import 'package:flutter/semantics.dart';

import 'package:enterprise_ui_playground/catalogue/catalogue.dart';
import 'package:enterprise_ui_playground/embed/embed_app.dart';
import 'package:enterprise_ui_playground/embed/embed_bridge.dart';

/// Web-only entrypoint for the preview runtime embedded by the Next.js site.
///
/// Build: `flutter build web -t lib/main_embed.dart --base-href=/runtime/`.
/// Load: `/runtime/?flow=<categorySlug>&sub=<flowSlug>&device=mobile&theme=light`
/// (optional `&safeTop=<px>&safeBottom=<px>`; `&semantics=1` builds the
/// accessibility tree, used by the poster capture script to find buttons).
/// After the first load the host switches flows over postMessage (see
/// [EmbedBridge]), so the Flutter engine boots only once per visit.
void main() {
  WidgetsFlutterBinding.ensureInitialized();

  final query = Uri.base.queryParameters;
  final fallback = firstFlow();
  final controller = EmbedController(
    flowSlug: query['flow'] ?? fallback?.category ?? '',
    subFlowSlug: query['sub'] ?? fallback?.flow ?? '',
    device: parseEmbedDevice(query['device']),
    safeArea: parseSafeArea(query['safeTop'], query['safeBottom']),
    brightness: parseEmbedBrightness(query['theme']),
  );
  final bridge = EmbedBridge(controller)..listen();
  if (query['semantics'] == '1') {
    SemanticsBinding.instance.ensureSemantics();
  }

  final previousOnError = FlutterError.onError;
  FlutterError.onError = (details) {
    bridge.post('flow:error', {'message': details.exceptionAsString()});
    previousOnError?.call(details);
  };

  runApp(
    EmbedApp(
      controller: controller,
      onRouteChanged: (depth, name) =>
          bridge.post('flow:route', {'depth': depth, 'name': name}),
    ),
  );

  WidgetsBinding.instance.addPostFrameCallback(
    (_) => bridge.post('flow:ready', {
      'flow': controller.flowSlug,
      'sub': controller.subFlowSlug,
    }),
  );
}
