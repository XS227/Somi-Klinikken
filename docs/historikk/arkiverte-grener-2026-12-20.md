# Arkiverte grener (20. desember 2026)

Ved opprydding ble grener som hører til **lukkede eller merget pull requests** slettet fra GitHub. Ingenting er tapt: hver pull request beholder commitene sine (`refs/pull/<nr>/head`), så en gren kan gjenopprettes med `git fetch origin pull/<nr>/head:<gren>`.

Grener uten pull request (`docs/somi-seo-deploy-20261129`, `feat/newsletter-module-20261013`) og grener med åpen PR ble ikke rørt.

| Gren | PR | Status | Tittel |
|---|---|---|---|
| `feat/pmu-removal-20261022` | #161 | merget | Add PMU removal page and preserve the client's approved introduction verbatim |
| `feature/laser-november-2026` | #162 | merget | SOMI: Klargjør novemberkampanje 40 % på laser (9.–30.11.2026) |
| `fix/somi-november-premium-copy-20261102` | #163 | merget | SOMI: November hos SOMI – oppdater til Katarinas ordvalg |
| `feature/somi-panelet-20261128` | #164 | merget | SOMI-panelet: modulbasert admin og SOMI-agent |
| `release/somi-return-20261128` | #165 | merget | SOMI: tilbake på hovedserveren – kode som kjører i produksjon 28.11 |
| `feature/somi-editor-approval-20261129` | #168 | merget | SOMI: Katarinas innholdstilgang og SETAEI-godkjenning for SEO og integrasjoner |
| `feature/somi-first-connection-20261129` | #172 | merget | SOMI: personlig velkomst til Katarina og tilkoblingsoversikt for Khabat |
| `media/somi-videoer-190` | #194 | lukket | Legg til 15 originale MP4-filer for SOMI (#190) |
| `feat/homepage-refresh-20261219` | #195 | merget | Forside: stående video, kategorikort, resultater, FAQ og SEO-tittel |
| `feat/behandling-videoer-20261219` | #196 | merget | Videoer: 13 av 15 klipp på behandlingssider og Om oss (#190) |
| `demo/somi-timebestilling` | #197 | merget | SOMI – interaktiv bookingdemo med klinikkens profil |
| `feat/somi-circle-polish-20261219` | #198 | merget | SOMI Circle: merkevare og rettinger i bookingdemoen (mot #197) |
| `media/somi-klinikkbilder-desember` | #200 | merget | SOMI – klinikkbilder på nettsiden og i SOMI Circle |
| `feat/charcoal-primary-buttons-20261219` | #201 | merget | Charcoal som primærknapp, dusty rose som aksent |
| `fix/header-logo-20261219` | #202 | merget | Header: logoen var for liten og nesten usynlig |
| `feat/nytt-fra-somi-reels-20261219` | #203 | merget | Nytt fra SOMI: 12 artikler med Instagram Reels (#189) |
| `fix/sitemap-revalidate-20261219` | #204 | merget | Sitemap: revalider hver time |
| `fix/somi-header-logo-42px` | #205 | merget | SOMI – vis logoen i ca. 42 px på mobil, Fold og desktop |
| `feat/somi-o-booking-circle` | #206 | merget | Bookingdemo – bruk SOMI-agentens O på Min side og som favicon |
| `feat/somi-o-circle-favicon` | #207 | merget | SOMI Circle og favicon – bruk O-en fra SOMI-agenten |
| `feat/somi-mobile-menu-fold` | #208 | merget | SOMI – rund logo og skreddersydd meny for mobil og Fold |
| `fix/logo-not-circle-20261219` | #209 | merget | Header: logo på avrundet flis, ikke sirkel |
| `feat/somi-warm-grey-header` | #210 | merget | SOMI – samme lysegrå bakgrunn på logo og hele toppmenyen |
| `feat/forside-jul-20261219` | #211 | merget | Forside: lysere hero med juletema, 3 behandlingskort, bilder i Nytt fra SOMI |
| `feat/somi-videoplayer-20261219` | #212 | merget | Om-siden: egen SOMI-videospiller og statistikkboksene på én rad |
| `feat/meny-og-video-20261219` | #213 | merget | Meny: nedtrekk under Behandlinger. Behandlingssider: konsultasjon og video side om side |
| `feat/somi-vipps-circle-resepsjon` | #214 | merget | SOMI – Vipps for kunder, Min side, Circle og rød O på forsiden |
| `fix/meny-video-sok-20261219` | #216 | merget | Meny, videospiller og søk på /behandlinger – rettinger |
| `feat/somi-gavekort-bilde` | #218 | merget | Gavekort – vis kortet og konvolutten fra SOMI |
| `fix/circle-login-landing-20261219` | #219 | merget | Min side: rett til innloggingssiden (SOMI Circle med bilde) |
| `feat/circle-medlemspanel-20261219` | #220 | merget | Circle: tydelig bekreftelse, medlemspanel og invitasjon på booking |
| `fix/circle-mobile-portrait` | #222 | merget | Skjul digital resepsjonist og vis toppen av portrettet på Min side |
| `feat/booking-ekte-data-20261219` | #223 | merget | Bookingforhåndsvisning med ekte data + Hano-grensesnitt |
| `fix/somi-original-o` | #224 | merget | Bruk original rosa O fra SOMI-logoen (oppfølger til #221) |
| `seo/somi-sandnes-bryn-voks` | #225 | merget | SEO-oppfølging: microblading, brasiliansk voksing, forsidens meta og liggende lipblush-videoer (oppfølger til #217) |
| `codex/create-index.html-for-somi-klinikk` | #1 | merget | Add static SOMI Klinikk landing page |
| `codex/create-global-css-styles` | #2 | merget | Add global stylesheet for Somi Klinikk |
| `codex/create-global-css-styles-m74uz8` | #3 | merget | Update team images placement and add team section markup |
| `codex/update-css-for-team-grid-layout` | #4 | merget | Adjust team grid spacing |
| `codex/remove-section-and-update-content` | #5 | merget | Update homepage with blog section and chat widget |
| `codex/add-feedback-section-with-testimonials` | #6 | merget | Add testimonial sections with feedback cards |
| `codex/update-logo-url` | #7 | merget | Update logo asset and restore mobile navigation |
| `codex/fix-responsive-layout-issues` | #8 | merget | Improve team responsiveness and visuals |
| `codex/replace-feedback-with-kasjost-asi-review` | #9 | merget | Update homepage testimonial with Kasjost Asi feedback |
| `codex/create-service-page-with-categories-and-services` | #10 | merget | Add full service page with category listings |
| `codex/update-index-service-section-and-sync-settings` | #11 | merget | Align services list and stabilize chat layout |
| `codex/fix-design-and-size-on-services-page` | #12 | merget | Improve services page layout and footer |
| `codex/hide-ai-chat-bot` | #13 | merget | Hide AI chat widget |
| `codex/update-service-prices-and-times` | #14 | merget | Add pricing and duration details to services |
| `codex/update-links-in-ordering-and-team-section` | #15 | merget | Update booking links and team Instagram profiles |
| `codex/update-html-structure` | #16 | merget | Enhance FAQ and contact form |
| `codex/create-blogg.html-and-update-index` | #17 | merget | Add dedicated blog page and update homepage links |
| `codex/update-hero-styles-to-fix-overflow` | #18 | merget | Adjust hero visuals stacking and overflow |
| `codex/update-.hero-lines-for-more-glow` | #19 | merget | Enhance hero lines glow animation |
| `codex/uniform-image-frame-styles-for-components` | #20 | merget | Refine mirror frame styling for hero and team |
| `codex/remove-instagram-icon-from-cta-button` | #21 | merget | Update team CTAs and restore SOMI AI chat |
| `codex/update-photo-for-kasjost-asi` | #22 | merget | Add photo for Kasjost Asi review |
| `codex/add-instagram-section-to-blog` | #23 | merget | Add Instagram embed section |
| `codex/update-css-classes-for-consistency` | #24 | merget | Add Instagram section styling |
| `codex/update-team-cards-layout` | #25 | merget | Oppdater teamkort |
| `codex/update-css-styles-for-team-card` | #26 | merget | Update team card styling |
| `codex/update-somi-instagram-section-html` | #27 | merget | Update Instagram section embeds |
| `codex/update-css-styles-for-instagram-section` | #28 | merget | Update Instagram section styling |
| `codex/update-photo-for-kasjost-asi-ruknz1` | #29 | merget | Update blog hero image |
| `codex/update-instagram-section-and-css` | #30 | merget | Update Instagram section layout and styling |
| `codex/update-services-page-html` | #31 | merget | Update services page layout |
| `codex/update-services-page-html-kxbcxz` | #32 | merget | Add brow and lash treatments to services page |
| `codex/update-services-page-html-mpc323` | #33 | merget | Add Dermalogica skincare category to services page |
| `codex/update-services-page-html-ma9w3p` | #34 | merget | Add hudpleie category info texts |
| `codex/update-services-page-html-4qrggx` | #35 | merget | Add permanent makeup services category |
| `codex/update-v1.html-and-behandlinger.html` | #36 | merget | Refresh behandlinger design and navigation |
| `codex/update-website-pages-design-and-content` | #37 | merget | Add new informational pages and refresh contact details |
| `codex/verify-css-file-usage-and-create-faq-page` | #38 | merget | Add FAQ page and streamline pricing presentation |
| `codex/verify-css-file-usage-and-create-faq-page-ujgoaf` | #39 | merget | Refresh navigation structure and branding assets |
| `codex/verify-css-file-usage-and-create-faq-page-uatpwl` | #40 | merget | Add main stylesheet and standardize viewport meta tags |
| `codex/verify-css-file-usage-and-create-faq-page-metum6` | #41 | merget | Update team.html layout |
| `codex/update-somi.css` | #42 | merget | Enhance team CTA and add reviews styling |
| `codex/update-somi.css-sy4voe` | #43 | merget | Consolidate CSS into single stylesheet |
| `codex/implement-partials-for-header-and-footer` | #44 | merget | Add shared header/footer partials and asset structure |
| `codex/fix-header-and-css-path-on-all-pages` | #45 | merget | Normalize site header placeholders across pages |
| `codex/fix-mobile-menu-toggle-functionality` | #46 | merget | Fix mobile navigation toggle handling |
| `codex/add-css-for-pricing-layout-in-somi.css` | #47 | merget | Add pricing table styles |
| `codex/style-contact-page-markup` | #48 | merget | Add styling for contact layout and form groups |
| `codex/update-priser.html-with-new-services` | #49 | merget | Oppdater prisinformasjon for microblading, PMU og laserfjerning |
| `codex/create-content-outline-for-treatments-page` | #50 | merget | Add expanded brow and permanent makeup treatment listings |
| `codex/replace-logo.svg-with-logo-for-mobile.png` | #51 | merget | Remove logo-for-mobile asset |
| `codex/replace-logo.svg-with-logo-for-mobile.png-a5r1dl` | #52 | merget | Replace Setaei footer logo image with styled text link |
| `codex/fix-header-and-footer-display-issue` | #53 | merget | Fix header and footer partial fetch paths |
| `codex/fix-header-and-footer-display-issue-nn1ktw` | #54 | merget | Improve partial loader error handling |
| `codex/add-site-header-and-site-footer-to-pages` | #55 | merget | Ensure header and footer hosts are documented on all pages |
| `codex/add-script-tag-for-site.js` | #56 | merget | Add cache busting to site.js includes |
| `codex/add-mobile-navigation-styles-and-functionality` | #57 | merget | Improve mobile navigation handling |
| `codex/update-footer-links-and-menu` | #58 | merget | Update homepage content and footer layout |
| `codex/remove-knaopen-from-header` | #59 | merget | Remove header CTA and update footer branding |
| `codex/update-cta-to-link-to-behandling.html` | #60 | merget | Update treatment CTA links |
| `codex/fix-broken-codes-and-layout-errors` | #61 | merget | Improve header consistency and streamline hero sections |
| `codex/create-header.css-for-styling` | #62 | merget | Add header stylesheet |
| `codex/create-header.js-for-mobile-menu` | #63 | merget | Add header mobile menu script |
| `codex/add-header-styles-and-scripts` | #64 | merget | Add header asset includes to site pages |
| `codex/check-for-overflow-and-z-index-issues` | #65 | merget | Centralize header styling |
| `codex/fix-menu-opening-bug` | #66 | merget | Fix mobile menu and refresh homepage |
| `codex/add-folder-structure-to-repository` | #67 | merget | Add frontend asset structure and placeholders |
| `codex/update-css-variables-for-styles` | #68 | merget | Add core CSS token and component files |
| `codex/review-asynchronous-partials-loading` | #69 | merget | Update site scripts |
| `codex/refactor-header-and-footer-layout` | #70 | merget | Update header and footer layout |
| `codex/create-index.html-from-template` | #71 | merget | Replace index page with provided template |
| `codex/style-prices-page-components` | #72 | merget | Add dedicated styles for prices page |
| `codex/update-prices-list-content` | #73 | merget | Update prices page layout |
| `codex/verify-services-on-behandlinger.html` | #74 | merget | Fix site scripts init to prevent blank page |
| `codex/verify-services-on-behandlinger.html-v42vzy` | #75 | merget | Improve base paths and partial loading |
| `codex/fix-base-href-configuration` | #76 | merget | Set base href to root path |
| `codex/fix-base-href-configuration-y01mqp` | #77 | merget | Adjust mobile toolbar spacing and table header on small screens |
| `codex/fix-footer-design-on-contact-page` | #78 | merget | Align contact page footer with shared layout |
| `codex/fix-footer-design-on-contact-page-rff6t6` | #79 | merget | Ensure contact page uses shared layout |
| `codex/remove-all-pages-except-index.html` | #80 | merget | Remove extra site pages |
| `codex/create-header-and-footer-html-in-/partials` | #81 | merget | Rebuild landing page with partial header and footer |
| `codex/create-header-and-footer-html-in-/partials-eiv205` | #82 | merget | Centralize booking config and update header CTAs |
| `codex/update-treatments-data-and-html-pages` | #83 | merget | Add treatment detail pages and contact navigation updates |
| `codex/add-privacy-policy-and-blog-articles` | #84 | merget | Add privacy page, footer updates, and blog content |
| `codex/add-privacy-policy-and-blog-articles-a0sjqe` | #85 | merget | Add privacy page, footer updates, blog content, and FAQ |
| `codex/add-privacy-policy-and-blog-articles-68ewja` | #86 | lukket | Improve blog styling and content |
| `codex/fix-site.js` | #87 | merget | Add automatic current year update |
| `codex/update-footer.css-styles` | #88 | merget | Refine footer styling |
| `codex/update-footer.html-structure` | #89 | merget | Update footer layout to new design |
| `codex/fix-font-color-in-blogg.html` | #90 | merget | Fix blog page text color |
| `codex/remove-classes-from-footer.css` | #91 | merget | Remove unused footer links and styles |
| `codex/remove-classes-from-footer.css-n2vw1q` | #92 | lukket | Fix footer layout to match styles |
| `codex/remove-classes-from-footer.css-mrq8uq` | #93 | merget | Fix footer layout to match styles |
| `codex/update-team-photos-on-about-us-page` | #94 | merget | Update about page imagery and team photos |
| `codex/feilsk-index.html` | #95 | merget | Fix contact details on homepage |
| `codex/fix-search-issues-in-header-and-footer` | #96 | merget | Fix header asset references |
| `codex/create-booking.html-with-full-screen-iframe` | #97 | merget | Add full-screen booking page with Anolla iframe |
| `codex/sjekk-bugs-og-kjr-tester` | #98 | merget | Improve booking flow and align booking links |
| `codex/remove-mutationobserver-and-refactor-init` | #99 | merget | Handle includes done event |
| `codex/update-booking-link-across-application` | #100 | merget | Embed internal booking page and update booking links |
| `codex/add-filter-chip-section-to-category-page` | #101 | merget | Add filter chip navigation to treatment categories page |
| `codex/update-iframe-on-booking-page` | #102 | merget | Update booking iframe to new bestille link |
| `codex/add-category-chips-and-faq-chatbot` | #103 | merget | Revamp FAQ page with category navigation and AI chatbot |
| `codex/update-team-and-services-pages` | #104 | merget | Oppdater team, behandlinger og nye SEO-kategorisider |
| `codex/update-homepage-layout-and-sections` | #105 | merget | Oppdater forside med nye seksjoner og kompakt footer |
| `codex/implement-somi-shapes-and-architecture` | #106 | merget | Implement SOMI architectural shape system, spacing, and header panel behavior |
| `codex/remove-cta-button-from-footer-menu` | #107 | merget | Add Instagram feed + modal to footer; replace hero Instagram with YouTube; swap Katarina image for showreel; remove footer CTA |
| `codex/check-instagram-post-feed-issues` | #108 | merget | Render real Instagram embeds in footer feed |
| `codex/create-entry-view-mockup-for-somi-klinikken` | #109 | merget | Implement visual entry-view redesign for homepage |
| `codex/replace-youtube-video-on-homepage` | #110 | merget | Replace hero YouTube with local video, improve responsive header, and hashtag-filtered Instagram feed |
| `codex/update-photos-for-clinic-interior` | #111 | merget | Update gallery image paths on om.html |
| `codex/add-concentric-arch-lines-using-svg` | #112 | merget | Add subtle concentric SVG arch lines to hero background |
| `codex/fix-missing-content-on-pages` | #113 | merget | Fix blank pages by applying scroll reveal to `.reveal` elements |
| `codex/restore-gift-card-to-top-menu` | #114 | merget | Oppdater toppmeny og Instagram-feed — legg til Resultater/Gavekort og fjern Start |
| `codex/update-homepage-video-elements` | #115 | merget | Update homepage video sources on hero and About SOMI section |
| `codex/make-header-sticky` | #116 | merget | Make header fixed (sticky) and update Arianna/Emma image paths |
| `codex/update-logo-url-and-menu-behavior` | #117 | merget | Oppdater hovedmeny, forside og footer-interaksjoner |
| `codex/update-homepage-video-and-images` | #118 | merget | Replace Arianna team image with homepage video |
| `codex/add-parallax-scroll-effect-to-image` | #119 | merget | Homepage: parallax booking overlay and Bryn & vipper category video |
| `codex/add-access-popup-with-code-input` | #120 | merget | Legg til midlertidig tilgangspopup med kodebeskyttelse |
| `codex/update-logo-url-and-add-social-icons` | #121 | merget | Juster under-arbeid-popup: kun Instagram og bookinglenke i ny fane |
| `codex/add-images-and-videos-to-results-page` | #122 | merget | Oppdater resultatsiden med nye bilder og videoer |
| `codex/replace-image-with-video-in-booking-section` | #123 | merget | Legg til parallax-video i «Slik booker du riktig behandling» |
| `codex/replace-video-for-faglig-trygghet` | #124 | merget | Bytt video i seksjonen «Faglig trygghet i rolige omgivelser» |
| `codex/create-animated-svg-background-with-arch-lines` | #125 | merget | Add subtle animated white arch-line SVG background to homepage |
| `codex/update-category-section-with-treatment-images` | #126 | merget | Replace homepage category videos with requested images |
| `codex/add-access-restriction-with-code-entry` | #127 | merget | Require session-only access code and blur background while site is locked |
| `codex/add-google-review-section-before-footer` | #128 | merget | Add branded Google reviews section before footer on homepage |
| `codex/update-category-pages-with-reviews-and-images` | #129 | merget | Show Google reviews on front & category pages and add practitioner card on treatment pages |
| `codex/replace-service-page-faq-with-homepage-section` | #130 | merget | Bytt ut 'Spørsmål?'-seksjon med forsidens booking-CTA på behandlingssider |
| `codex/gather-reviews-for-services-offered` | #131 | merget | Legg til utvalgte Google-anmeldelser og bookinginfo for Katarina på kategorisider |
| `codex/remove-demo-text-and-explanations` | #132 | merget | Replace demo text with real content, add reviews and new PMU øyenbryn service |
| `codex/create-leads.html-with-google-charts` | #133 | merget | Add leads.html admin-protected dashboard with Google Charts |
| `codex/update-pmu-oyenbryn.html-layout-and-content` | #134 | merget | Oppdater PMU øyenbryn-side med nytt seksjonsoppsett |
| `codex/update-popup-options-for-booking` | #135 | merget | Update access popup with booking CTA, admin access toggle and social links |
| `codex/create-category-page-pmu.html` | #136 | merget | Add PMU category page (pmu.html) |
| `codex/update-pmu.html-for-conversion-optimization` | #137 | merget | Redesign PMU page into conversion-focused landing layout |
| `codex/update-pmu.html-for-menu-integration` | #138 | merget | Legg til PMU-lenke i topp- og mobilmeny |
| `codex/fix-button-hover-style-and-layout` | #139 | merget | Improve desktop "Behandlinger" dropdown hover behavior and vertical layout |
| `codex/add-visible-tagline-on-about-us-page` | #140 | merget | Add visible tagline and update intro text on Om oss page |
| `codex/add-email-contact-button-and-update-booking-button` | #141 | merget | Standardize 'Book time' CTAs, add email contact options, and lighten primary button color |
| `codex/update-landing-page-introduction-text` | #142 | merget | Legg til introduksjonstekst for teamet på forsiden |
| `codex/update-prices-and-categories-layout` | #143 | merget | Make treatments and prices data-driven; update treatments data and UI spacing |
| `codex/oppdater-priser-fra-kategori-siden` | #144 | merget | Synkroniser behandlinger og priser med kategorisidene |
| `codex/update-index.html-with-employee-info` | #145 | merget | Oppdater ansattbeskrivelser på forside og team |
| `codex/update-top-menu-with-category-info` | #146 | merget | Oppdater toppmeny med fullskjerm kategorimeny |
| `codex/add-links-to-behandlinger-in-header-menu` | #147 | merget | Oppdater lenke til Behandlinger i header og synk kategorier i priser |
| `codex/update-team.html-with-employee-profiles` | #148 | merget | Oppdater team.html: fremhev Katarina som hovedprofil og ryddigere teampresentasjon |
| `codex/remove-pmu-from-menu` | #149 | merget | Fjern PMU/kategori-dropdown fra header og oppdater team-layout |
| `codex/create-mini-admin-panel-without-db` | #150 | merget | Legg til mini adminpanel uten database med JSON-lagring |
| `codex/check-header-area-for-layout-issues` | #151 | merget | Fix broken header logo asset references |
| `codex/kopier-kategorier-og-behandlinger-til-priser.html` | #152 | merget | Kompakter priser-siden og synkroniserer behandlinger/kategorier |
| `codex/update-om-oss-siden-tagline` | #153 | merget | Oppdater hero-tekst på Om oss-siden |
| `codex/style-behandlinger.html-like-priser.html` | #154 | merget | Stram opp Behandlinger-layout, legg til SEO og generer detaljsider for alle behandlinger |
| `codex/update-contact-page-for-conversions` | #155 | merget | Improve contact page CTAs: add email button, link onlinebooking, lighten primary buttons |
| `codex/fix-bug-for-treatment-detail-page` | #156 | merget | Preserve static treatment detail pages when treatments.json lookup fails |
| `codex/update-log-for-logosomi.png` | #157 | merget | Update logo image paths to /p/LogoSomi.PNG |
| `codex/update-index.html-layout` | #158 | merget | Reorder homepage sections and adjust team layout |
| `codex/reorganize-team-page-layout` | #159 | merget | Enforce team member order and responsive grid on team page |
