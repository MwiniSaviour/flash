const GTM_ID = "GTM-MF4FSMZN";

const inlineInit = `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());`;

export function GoogleTagManager() {
  return (
    <>
      <script async src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`} />
      <script dangerouslySetInnerHTML={{ __html: inlineInit }} />
    </>
  );
}
