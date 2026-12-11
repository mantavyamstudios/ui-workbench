// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import { cancel, isCancel } from "@clack/prompts";

/** `--name value` or `--name=value`. */
export function flag(
  name: string,
  args = process.argv.slice(2)
): string | undefined {
  const prefix = `--${name}=`;
  const inline = args.find((a) => a.startsWith(prefix));
  if (inline) {
    return inline.slice(prefix.length);
  }
  const i = args.indexOf(`--${name}`);
  const next = i === -1 ? undefined : args[i + 1];
  return next && !next.startsWith("--") ? next : undefined;
}

export const hasFlag = (name: string, args = process.argv.slice(2)) =>
  args.includes(`--${name}`);

/** Positional arguments (anything that isn't a flag or a flag's value). */
export function positionals(args = process.argv.slice(2)): string[] {
  const out: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith("--")) {
      if (
        !args[i].includes("=") &&
        args[i + 1] &&
        !args[i + 1].startsWith("--")
      ) {
        i++;
      }
      continue;
    }
    out.push(args[i]);
  }
  return out;
}

export const interactive = () =>
  Boolean(process.stdin.isTTY) && !hasFlag("yes");

/** Unwraps a prompt answer; exits cleanly on Ctrl+C. */
export function answer<T>(value: T): Exclude<T, symbol> {
  if (isCancel(value)) {
    cancel("Cancelled. Nothing was changed.");
    process.exit(0);
  }
  return value as Exclude<T, symbol>;
}

export function fail(message: string): never {
  console.error(message);
  process.exit(1);
}
