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

export function flowDart(folder: string, title: string): string {
  const cls = classFromFolder(folder);
  return `${licenseHeader("//")}
import 'package:material_ui/material_ui.dart';

import 'screens/details_screen.dart';

/// ${title}: the first screen of the flow.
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
/// - Hot reload without building the website: \`cd apps/runtime &&
///   flutter run\`, save, then press r in that terminal.
class ${cls} extends StatelessWidget {
  const ${cls}({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text(${dartString(title)})),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('Start here', style: theme.textTheme.headlineSmall),
              const SizedBox(height: 8),
              Text(
                'Replace this screen with the first screen of your reference.\\n\\n'
                'Hot reload: run \`cd apps/runtime && flutter run\` (phone, '
                'emulator, or add \`-d chrome\`). It runs only the Flutter app, '
                'without building the website. Save this file, then press r '
                'in that terminal: the change shows in about a second.\\n\\n'
                'Website: \`bun run dev\` rebuilds this flow about 30 s after '
                'each save; reload the page to see it.',
                style: theme.textTheme.bodyMedium,
              ),
              const Spacer(),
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
