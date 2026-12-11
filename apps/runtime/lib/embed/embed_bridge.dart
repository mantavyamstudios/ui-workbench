// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import 'dart:js_interop';

import 'package:web/web.dart' as web;

import 'embed_app.dart';

/// Extra parent origins allowed to drive the runtime, comma-separated, e.g.
/// `--dart-define=EMBED_ALLOWED_ORIGINS=http://localhost:3000`. The runtime's
/// own origin is always allowed (production serves it same-origin at
/// `/runtime/`).
const String _extraOrigins = String.fromEnvironment('EMBED_ALLOWED_ORIGINS');

/// postMessage bridge between the host page and [EmbedController].
///
/// Host → runtime: `flow:navigate {flow, sub}`, `flow:reset`,
/// `flow:device {kind, safeTop?, safeBottom?}`, `flow:theme {mode: light|dark}`.
/// Runtime → host: `flow:ready {flow, sub}`, `flow:route {depth, name}`,
/// `flow:error {message}`.
class EmbedBridge {
  EmbedBridge(this.controller)
    : allowedOrigins = {
        web.window.location.origin,
        ..._extraOrigins
            .split(',')
            .map((o) => o.trim())
            .where((o) => o.isNotEmpty),
      };

  final EmbedController controller;
  final Set<String> allowedOrigins;

  void listen() {
    web.window.addEventListener('message', _onMessage.toJS);
  }

  void _onMessage(web.MessageEvent event) {
    if (!allowedOrigins.contains(event.origin)) return;
    final data = event.data.dartify();
    if (data is! Map) return;
    switch (data['type']) {
      case 'flow:navigate':
        final flow = data['flow'];
        final sub = data['sub'];
        if (flow is String && sub is String) {
          controller.navigate(flow, sub);
          post('flow:ready', {'flow': flow, 'sub': sub});
        }
      case 'flow:reset':
        controller.reset();
      case 'flow:device':
        final kind = data['kind'];
        if (kind is String) {
          controller.setDevice(
            parseEmbedDevice(kind),
            safeArea: parseSafeArea(data['safeTop'], data['safeBottom']),
          );
        }
      case 'flow:theme':
        final mode = data['mode'];
        if (mode is String) {
          controller.setBrightness(parseEmbedBrightness(mode));
        }
    }
  }

  /// Sends [type] to the parent page. Only allowed origins can receive it.
  void post(String type, [Map<String, Object?> payload = const {}]) {
    final parent = web.window.parent;
    if (parent == null) return;
    final message = {'type': type, ...payload}.jsify();
    for (final origin in allowedOrigins) {
      parent.postMessage(message, origin.toJS);
    }
  }
}
