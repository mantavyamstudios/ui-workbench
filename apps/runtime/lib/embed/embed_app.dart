// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import 'package:material_ui/material_ui.dart';

import 'package:enterprise_ui_playground/catalogue/catalogue.dart';
import 'package:enterprise_ui_playground/catalogue/flow_reset_scope.dart';

/// Which screen class the host is simulating. The host page sizes the iframe
/// and draws the device; the runtime only applies the device's safe areas
/// (host-supplied, see [EmbedController.setDevice], else [defaultSafeArea]).
enum EmbedDevice { mobile, tablet, web }

/// Fallback safe areas when the host doesn't send its own: an iPhone-style
/// notch / home indicator on [EmbedDevice.mobile], none elsewhere.
EdgeInsets defaultSafeArea(EmbedDevice device) => device == EmbedDevice.mobile
    ? const EdgeInsets.only(top: 47, bottom: 34)
    : EdgeInsets.zero;

/// `top` / `bottom` from the host, or null when neither is given.
EdgeInsets? parseSafeArea(Object? top, Object? bottom) {
  double? asDouble(Object? v) =>
      v is num ? v.toDouble() : (v is String ? double.tryParse(v) : null);
  final t = asDouble(top);
  final b = asDouble(bottom);
  if (t == null && b == null) return null;
  return EdgeInsets.only(top: t ?? 0, bottom: b ?? 0);
}

EmbedDevice parseEmbedDevice(String? value) => EmbedDevice.values.firstWhere(
  (d) => d.name == value,
  orElse: () => EmbedDevice.mobile,
);

/// `dark` → [Brightness.dark]; anything else → [Brightness.light].
Brightness parseEmbedBrightness(String? value) =>
    value == 'dark' ? Brightness.dark : Brightness.light;

/// State the host page drives over postMessage: which flow is showing, the
/// simulated device, light/dark, and a reset counter.
class EmbedController extends ChangeNotifier {
  EmbedController({
    required this._flowSlug,
    required this._subFlowSlug,
    this._device = EmbedDevice.mobile,
    this._safeArea,
    this._brightness = Brightness.light,
  });

  String _flowSlug;
  String _subFlowSlug;
  EmbedDevice _device;
  EdgeInsets? _safeArea;
  Brightness _brightness;
  int _resetTick = 0;

  String get flowSlug => _flowSlug;
  String get subFlowSlug => _subFlowSlug;
  EmbedDevice get device => _device;
  EdgeInsets get safeArea => _safeArea ?? defaultSafeArea(_device);
  Brightness get brightness => _brightness;
  int get resetTick => _resetTick;

  void navigate(String flowSlug, String subFlowSlug) {
    _flowSlug = flowSlug;
    _subFlowSlug = subFlowSlug;
    _resetTick = 0;
    notifyListeners();
  }

  void reset() {
    _resetTick++;
    notifyListeners();
  }

  /// [safeArea] is the simulated device's status / navigation bar insets as
  /// drawn by the host; null falls back to [defaultSafeArea].
  void setDevice(EmbedDevice device, {EdgeInsets? safeArea}) {
    if (device == _device && safeArea == _safeArea) return;
    _device = device;
    _safeArea = safeArea;
    notifyListeners();
  }

  /// Switches the flow's Material theme in place (the flow keeps its state).
  /// Screens with hardcoded colours don't follow it.
  void setBrightness(Brightness brightness) {
    if (brightness == _brightness) return;
    _brightness = brightness;
    notifyListeners();
  }
}

/// Reports navigation depth inside the running flow to the host.
typedef EmbedRouteCallback = void Function(int depth, String? routeName);

/// Chrome-less runtime for one flow: no site header, no device frame. The
/// host page draws the frame around the iframe this runs in.
///
/// The flow gets its own [MaterialApp] (own Navigator + Overlay, clean
/// Material theme in the host's light/dark mode). Switching flow or resetting
/// re-keys that [MaterialApp], which drops any routes the flow pushed and
/// restarts it from its first screen.
class EmbedApp extends StatelessWidget {
  const EmbedApp({super.key, required this.controller, this.onRouteChanged});

  final EmbedController controller;
  final EmbedRouteCallback? onRouteChanged;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: controller,
      builder: (context, _) {
        final entry = findFlow(controller.flowSlug, controller.subFlowSlug);
        final safe = controller.safeArea;

        final Widget home = entry == null
            ? _NoFlow(
                flowSlug: controller.flowSlug,
                subFlowSlug: controller.subFlowSlug,
              )
            : Builder(builder: entry.builder);

        return MaterialApp(
          key: ValueKey(
            '${controller.flowSlug}/${controller.subFlowSlug}'
            '#${controller.resetTick}',
          ),
          debugShowCheckedModeBanner: false,
          theme: ThemeData(
            brightness: controller.brightness,
            useMaterial3: true,
          ),
          navigatorObservers: [
            if (onRouteChanged != null) _DepthObserver(onRouteChanged!),
          ],
          builder: (context, navigator) => MediaQuery(
            data: MediaQuery.of(context).copyWith(
              padding: safe,
              viewPadding: safe,
              textScaler: TextScaler.noScaling,
            ),
            child: FlowResetScope(
              reset: controller.reset,
              // Packages still on package:flutter/material.dart read this
              // theme through the bridge. Kept until they move to material_ui.
              // ignore: deprecated_member_use
              child: MaterialUiCompatibilityBridge(child: navigator!),
            ),
          ),
          home: home,
        );
      },
    );
  }
}

class _DepthObserver extends NavigatorObserver {
  _DepthObserver(this.onChanged);

  final EmbedRouteCallback onChanged;
  int _depth = 0;

  void _report(Route<dynamic>? top) => onChanged(_depth, top?.settings.name);

  @override
  void didPush(Route<dynamic> route, Route<dynamic>? previousRoute) {
    _depth++;
    _report(route);
  }

  @override
  void didPop(Route<dynamic> route, Route<dynamic>? previousRoute) {
    _depth--;
    _report(previousRoute);
  }

  @override
  void didRemove(Route<dynamic> route, Route<dynamic>? previousRoute) {
    _depth--;
    _report(previousRoute);
  }

  @override
  void didReplace({Route<dynamic>? newRoute, Route<dynamic>? oldRoute}) =>
      _report(newRoute);
}

/// Shown when the requested flow doesn't exist, or before any flow is added.
class _NoFlow extends StatelessWidget {
  const _NoFlow({required this.flowSlug, required this.subFlowSlug});

  final String flowSlug;
  final String subFlowSlug;

  @override
  Widget build(BuildContext context) {
    final message = flowCategories.isEmpty
        ? 'No flows yet.\nRun `bun run flow:new` to add the first one.'
        : '"$flowSlug/$subFlowSlug" is not in this Flutter build yet.\n\n'
              '`bun run dev` rebuilds it when flows change (about 30 s), '
              'or run `bun run build:embed`.';
    return Scaffold(
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Text(message, textAlign: TextAlign.center),
        ),
      ),
    );
  }
}
