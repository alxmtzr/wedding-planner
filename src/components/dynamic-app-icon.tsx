"use client";

import { useEffect } from "react";

/**
 * Synchronizes active favicon and iOS apple-touch-icon <link> elements whenever
 * the OS/browser color scheme (`prefers-color-scheme: dark`) changes live, so
 * browsers and iOS Home Screen sheets that don't re-evaluate `media` attributes
 * on icon links still receive the matching Light or Dark icon immediately.
 */
export function DynamicAppIcon() {
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");

    const upsertLink = (
      selector: string,
      attrs: Record<string, string>,
    ): HTMLLinkElement => {
      let el = document.head.querySelector<HTMLLinkElement>(selector);
      if (!el) {
        el = document.createElement("link");
        for (const [k, v] of Object.entries(attrs)) {
          el.setAttribute(k, v);
        }
        document.head.appendChild(el);
      }
      return el;
    };

    const syncIcons = (isDark: boolean) => {
      const faviconHref = isDark ? "/favicon-dark-64.png" : "/favicon-light-64.png";
      const appleHref = isDark
        ? "/apple-touch-icon-dark.png"
        : "/apple-touch-icon-light.png";

      const favLink = upsertLink('link[data-dynamic-icon="favicon"]', {
        rel: "icon",
        type: "image/png",
        sizes: "64x64",
        "data-dynamic-icon": "favicon",
      });
      if (favLink.getAttribute("href") !== faviconHref) {
        favLink.setAttribute("href", faviconHref);
      }

      const appleLink = upsertLink('link[data-dynamic-icon="apple"]', {
        rel: "apple-touch-icon",
        sizes: "180x180",
        "data-dynamic-icon": "apple",
      });
      if (appleLink.getAttribute("href") !== appleHref) {
        appleLink.setAttribute("href", appleHref);
      }
    };

    syncIcons(mq.matches);
    const onChange = (event: MediaQueryListEvent) => syncIcons(event.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return null;
}
