// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import { cn } from "@workspace/ui/lib/utils";
import { Card } from "fumadocs-ui/components/card";
import { ImageZoom } from "fumadocs-ui/components/image-zoom";
import { Step, Steps } from "fumadocs-ui/components/steps";
import { Tab } from "fumadocs-ui/components/tabs";
import defaultMdxComponents from "fumadocs-ui/mdx";
import type { MDXComponents } from "mdx/types";
import type { ComponentProps } from "react";

import { DocsTypeTable } from "@/components/docs/docs-type-table";
import { ExternalLink } from "@/components/docs/external-link";
import {
  Tabs,
  TabsContent,
  TabsContents,
  TabsList,
  TabsTrigger,
} from "@/components/radix-tabs";

import { Callout } from "./components/docs/callout";
import { CodeBlock, Pre } from "./components/docs/codeblock";
import type { CodeBlockProps } from "./components/docs/codeblock";

// use this function to get MDX components, you will need it for rendering MDX
export function getMDXComponents(components?: MDXComponents): MDXComponents {
  return {
    ...defaultMdxComponents,
    Card: ({ children, className, accent, ...props }) => (
      <Card
        className={cn(
          "bg-accent/50 flex flex-col items-center justify-center border-none py-7 [&_svg]:size-10 [&>div]:border-none [&>div]:bg-transparent [&>div]:shadow-none [&>h3]:text-base [&>h3]:text-current",
          accent && "[&>h3]:text-fd-muted-foreground",
          className
        )}
        {...props}
      >
        {children}
      </Card>
    ),
    TypeTable: DocsTypeTable,
    ExternalLink,
    Steps,
    Step,
    Callout,
    Tabs,
    TabsList,
    TabsTrigger,
    TabsContents,
    TabsContent,
    Tab,
    ImageZoom,
    img: (props: ComponentProps<typeof ImageZoom>) => (
      <ImageZoom
        {...props}
        className={cn("border-border/60 rounded-lg border", props.className)}
      />
    ),
    pre: (props: CodeBlockProps) => (
      <CodeBlock {...props}>
        <Pre>{props.children}</Pre>
      </CodeBlock>
    ),
    // caller-supplied overrides win
    ...components,
  };
}
