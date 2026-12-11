// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

"use client";

import { useIsMobile } from "@workspace/ui/hooks/use-mobile";
import { useEffect, useState } from "react";

import { IDENTITY, OWNER_NAME, STUDIO_URL } from "@/lib/site";

import { Bunny } from "./bunny";

export const Footer = ({ lastUpdate }: { lastUpdate?: Date }) => {
  const [isNightTime, setIsNightTime] = useState<boolean>(true);
  const isMobile = useIsMobile();

  useEffect(() => {
    const getVietnamHour = () => {
      const vnTimeString = new Date().toLocaleString("en-US", {
        timeZone: "Asia/Ho_Chi_Minh",
        hour: "numeric",
        hour12: false,
      });
      return Number.parseInt(vnTimeString, 10);
    };

    const vnHour = getVietnamHour();
    const isNight = vnHour >= 18 || vnHour < 6;
    setIsNightTime(isNight);
  }, []);

  return (
    <div className="-mt-2 mb-7 flex w-full flex-col-reverse justify-between lg:flex-row lg:items-center lg:gap-2">
      <div className="prose prose-sm text-muted-foreground flex size-full items-center justify-start text-sm">
        <div className="flex items-center">
          <p className="m-0! truncate text-start whitespace-normal">
            Built by{" "}
            <a href={STUDIO_URL} rel="noopener noreferrer" target="_blank">
              {OWNER_NAME}
            </a>
            . {IDENTITY.tagline}
          </p>

          {!isMobile && <Bunny className="mb-2" sleeping={isNightTime} />}
        </div>
      </div>

      {lastUpdate && (
        <p className="text-muted-foreground flex items-center gap-1 text-sm text-nowrap">
          Last updated:{" "}
          <span
            className="bg-accent text-foreground rounded-sm px-1.5 py-0.75 text-[13px] font-medium"
            suppressHydrationWarning
          >
            {/* DD/MM/YYYY */}
            {lastUpdate.toLocaleDateString("en-GB", {
              day: "2-digit",
              month: "2-digit",
              year: "numeric",
            })}
          </span>
          {isMobile && <Bunny sleeping={isNightTime} />}
        </p>
      )}
      {!lastUpdate && isMobile && <Bunny sleeping={isNightTime} />}
    </div>
  );
};
