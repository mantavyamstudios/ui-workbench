// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import { readConfig } from "../identity/config.mts";
/**
 * Files `bun run flow:new` creates. The generated flow is the example: two
 * screens, a push between them, and comments that explain the rules.
 */
import { classFromFolder } from "../lib/naming.mts";
import type { FlowReference } from "./scan.mts";

const yamlString = (value: string) => JSON.stringify(value);

/** License header for new files: the copy owner's name (site.config.yaml). */
export function licenseHeader(comment: "//" | "#"): string {
  const { license } = readConfig();
  return `${comment} SPDX-License-Identifier: MIT\n${comment} Copyright (c) ${new Date().getFullYear()} ${license.holder}\n`;
}

export function categoryYaml(title: string, blurb: string): string {
  return `${licenseHeader("#")}
# A category groups flows on the site (/flows) and in the launcher.
title: ${yamlString(title)}
# One line shown under the category's heading on /flows.
blurb: ${yamlString(blurb)}
# Optional: lower numbers come first; categories without one are sorted by title.
# order: 1
`;
}

export function flowYaml(options: {
  description: string;
  reference?: FlowReference;
  title: string;
}): string {
  const { reference } = options;
  const referenceBlock = reference
    ? `reference:
  url: ${yamlString(reference.url)}${reference.source ? `\n  source: ${yamlString(reference.source)}` : ""}${reference.app ? `\n  app: ${yamlString(reference.app)}` : ""}`
    : `# reference:
#   url: https://…        # where the design comes from (Mobbin, Dribbble, Behance, …)
#   source: Dribbble
#   app: Spotify`;
  return `${licenseHeader("#")}
# Everything the site shows about this flow. The folder name is its URL:
# a folder named logging_in is /flows/<category>/logging-in.
title: ${yamlString(options.title)}
# One sentence about what the flow does. Shown on its gallery card and page.
description: ${yamlString(options.description)}
# Drafts run locally (launcher, \`bun run dev\`) but are left out of the
# deployed site. Set it to false when the flow is finished.
draft: true
${referenceBlock}
# Optional: lower numbers come first in the category; otherwise sorted by title.
# order: 1
# Optional: shown under "Notes" on the flow's page (Markdown).
# notes: |
#   What you learned building it, or how it differs from the reference.
`;
}

export function flowDart(
  categoryFolder: string,
  folder: string,
  title: string
): string {
  const cls = classFromFolder(folder);
  const file = `apps/runtime/lib/flows/${categoryFolder}/${folder}/flow.dart`;
  return `${licenseHeader("//")}
import 'package:material_ui/material_ui.dart';

import 'screens/details_screen.dart';

/// ${title}: the first screen of the flow.
/// File: ${file}
///
/// How a flow is built:
/// - Everything for this flow stays in this folder: \`screens/\` (one widget
///   per screen), \`widgets/\` (pieces used by several screens), \`data/\`
///   (mock data) and \`assets/\` (images, audio — registered automatically).
/// - Don't import from other flows. Copy what you need into this folder.
/// - Move between screens with \`Navigator.of(context).push\`. The site and
///   the launcher give every flow its own Navigator, so this screen is the
///   first route.
/// - The site runs flows on the web: pick packages that support web
///   (check "Platform" on pub.dev) and add them with \`flutter pub add\`.
/// - Keep the class name: the flow list finds the flow by it.
///
/// Develop with hot reload (the website is a static build that only
/// \`bun run dev\` refreshes, about 30 s after each save):
///   \`cd apps/runtime && flutter run -d <device>\`
///   (-d chrome, -d emulator-5554, -d iPhone; \`flutter devices\` lists IDs)
/// Then save and press r in that terminal (R restarts).
class ${cls} extends StatelessWidget {
  const ${cls}({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final heading = theme.textTheme.titleMedium;
    final body = theme.textTheme.bodyMedium;
    final code = body?.copyWith(fontFamily: 'monospace');
    Widget gap([double height = 12]) => SizedBox(height: height);
    Widget row(String target, String command) => Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(width: 120, child: Text(target, style: body)),
          Expanded(child: Text(command, style: code)),
        ],
      ),
    );

    return Scaffold(
      appBar: AppBar(title: const Text(${dartString(title)})),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Expanded(
                child: SingleChildScrollView(
                  child: SelectionArea(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Start here', style: theme.textTheme.headlineSmall),
                        gap(8),
                        Text(
                          'Replace this screen with the first screen of your '
                          'reference. Edit:',
                          style: body,
                        ),
                        gap(8),
                        Text(${dartString(file)}, style: code),
                        gap(8),
                        Text(
                          'Put the other screens in screens/ next to it.',
                          style: body,
                        ),
                        gap(20),
                        Text("What you're looking at", style: heading),
                        gap(8),
                        Text(
                          '• On the website, this is a static web build. It '
                          "doesn't change when you save. \`bun run dev\` "
                          'rebuilds it about 30 s after each save; then reload '
                          'the page.\\n'
                          '• Hot reload (changes in about a second) works only '
                          'in an app started with \`flutter run\`.',
                          style: body,
                        ),
                        gap(20),
                        Text('Best way to build this flow', style: heading),
                        gap(8),
                        Text(
                          'In a terminal, from the repository root:',
                          style: body,
                        ),
                        gap(8),
                        Text(
                          'cd apps/runtime\\nflutter run -d <device>',
                          style: code,
                        ),
                        gap(8),
                        Text(
                          'Pick this flow in the list. Save a file, then press '
                          'r in that terminal to hot reload, or R to restart.',
                          style: body,
                        ),
                        gap(12),
                        Text('<device> picks where it opens:', style: body),
                        gap(8),
                        row(
                          'Android emulator',
                          'flutter emulators --launch <id>\\n'
                              'flutter run -d emulator-5554',
                        ),
                        row(
                          'iOS simulator (Mac)',
                          'open -a Simulator\\nflutter run -d iPhone',
                        ),
                        row('Chrome', 'flutter run -d chrome'),
                        row('Android phone (USB)', 'flutter run -d <id>'),
                        gap(8),
                        Text(
                          'Tip: Chrome is lighter (about 1 GB of memory, '
                          'against 3–6 GB for an emulator) and fine for '
                          'building screens. Before setting draft: false, '
                          'check the flow on an emulator or phone: the '
                          'keyboard, back gesture, safe areas and platform '
                          'look differ there.',
                          style: body,
                        ),
                        gap(8),
                        Text(
                          '\`flutter devices\` lists the IDs. Without -d, '
                          'Flutter asks when more than one device is '
                          'connected.\\n\\n'
                          'Only the Flutter app is built, not the website, so '
                          "it's faster and uses less memory. Look at the "
                          'website when you need to, with \`bun run dev\`.',
                          style: body,
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              gap(16),
              FilledButton(
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (context) => const DetailsScreen(),
                  ),
                ),
                child: const Text('Continue'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
`;
}

export function detailsScreenDart(): string {
  return `${licenseHeader("//")}
import 'package:material_ui/material_ui.dart';

import 'package:enterprise_ui_playground/catalogue/flow_reset_scope.dart';

/// The second screen. Add one file per screen in this folder.
class DetailsScreen extends StatelessWidget {
  const DetailsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Details')),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text('The flow continues here.'),
              const Spacer(),
              // The last screen of a flow usually restarts it.
              FilledButton(
                onPressed: () {
                  final scope = FlowResetScope.maybeOf(context);
                  if (scope != null) {
                    scope.reset();
                  } else {
                    Navigator.of(context).pop();
                  }
                },
                child: const Text('Done'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
`;
}

const dartString = (value: string) =>
  `'${value.replaceAll("\\", "\\\\").replaceAll("'", "\\'").replaceAll("$", "\\$")}'`;
