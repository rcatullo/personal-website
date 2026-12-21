// KaTeX stylesheet, version-aligned with the katex JS package
// (package.json: katex ^0.19.1). The SRI hash is the sha384 of
// https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/katex.min.css as
// served by jsDelivr; the CSS references its fonts relatively, so
// they load from the same jsDelivr package path (allowed by the CSP
// font-src in middleware.ts). When bumping katex, update the version
// and recompute the hash:
//   curl -sL https://cdn.jsdelivr.net/npm/katex@<version>/dist/katex.min.css \
//     | openssl dgst -sha384 -binary | openssl base64 -A
export const katexCSS = `
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/katex.min.css" integrity="sha384-WwGtaC6ywCHxA5cstpj/3+xIZvTez8dq2IcBQaXRkenHZ7FVVq1ZROtURwfbtTlG" crossOrigin="anonymous"/>
`
