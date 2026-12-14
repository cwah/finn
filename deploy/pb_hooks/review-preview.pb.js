// Link unfurlers read the initial HTML without running the authenticated player.
// Serve the regular sign-in shell with public artwork only for the edition URL.
routerUse((e) => {
  const url = e.request.url;
  if (url.path !== '/' || url.query().get('review') !== '2026' ||
      !['GET', 'HEAD'].includes(e.request.method)) return e.next();

  const shell = toString($os.readFile(__hooks + '/../pb_public/index.html'));
  const preview = `
    <meta property="og:type" content="website">
    <meta property="og:url" content="https://finnbook.wahsin.ski/?review=2026">
    <meta property="og:site_name" content="finnbook.wahsin.ski">
    <meta property="og:title" content="Finn Unwrapped 2026 🎁">
    <meta property="og:description" content="One tiny human. One unforgettable year.">
    <meta property="og:image" content="https://finnbook.wahsin.ski/assets/finn-unwrapped-social.png">
    <meta property="og:image:type" content="image/png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="Finn Unwrapped 2026 with a smiling rainbow ear hat on a plum background">
    <meta name="twitter:card" content="summary_large_image">
    <link id="review-icon" rel="icon" type="image/x-icon" sizes="16x16 32x32 48x48 64x64" href="/assets/finn-unwrapped.ico">
  `;
  e.response.header().set('Cache-Control', 'no-cache');
  return e.html(200, shell.replace('</head>', preview + '</head>'));
});
