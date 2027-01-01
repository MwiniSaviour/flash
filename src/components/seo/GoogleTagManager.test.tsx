import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { GoogleTagManager } from "./GoogleTagManager";

describe("GoogleTagManager", () => {
  it("renders the GTM loader and dataLayer initializer", () => {
    const html = renderToStaticMarkup(<GoogleTagManager />);

    expect(html).toContain(
      'src="https://www.googletagmanager.com/gtm.js?id=GTM-MF4FSMZN"',
    );
    expect(html).toContain("window.dataLayer = window.dataLayer || [];");
    expect(html).toContain("gtag('js', new Date());");
  });
});
