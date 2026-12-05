# Radio Programming — web-based radio programming prototype

Radio programming knowledge, tools, and databases for blind, deafblind, and low-vision amateur radio operators. Includes an accessible web radio-programming service and a resources page linking accessible software such as Accessible GD77, OpenGD77, and OpenRTX.

This is a prototype website that will program amateur radios from the web. A user picks a radio, picks what they want on it, and gets a channel list for that radio. The service is built accessibility-first for blind, low-vision, and deafblind operators, and it works for sighted operators too. The concept came from Patricia Hawkins, KE0TGA, and Gregory Rosenberg, AB9MZ, both admins of Visually Inconvenienced Hams, a Facebook group for blind and visually impaired amateur radio operators.

## Status of this build

This build is version 0.1.0, dated 2026-12-05, and it is the first part of Phase 1: the site, the catalogs, the channel-list builder, and CHIRP CSV export, all with sample data. It has no backend and no accounts. It cannot write to a radio yet. The in-browser radio writing step, which runs CHIRP drivers in the page, is the next step and waits on a license decision about WebCHIRP. Most of the data files are sample data for layout testing, and the files say so. The repeater entries are marked SAMPLE and are not real listings. The public safety entries are marked SAMPLE, use invented frequencies, and are receive only with transmit disabled. No real police or fire frequencies are anywhere in this prototype. The UHF itinerant, GMRS and FRS, marine VHF, and CB groups are the standard published channel sets, and every channel in those four groups is receive only with transmit disabled, because most amateur radios are not certified for those services.

## What is in this build

- index.html explains the service, who it is for, how it will work, and the prototype status in plain words.

- radios.html shows the sample radio catalog as a table with real headers, plus a details section for each radio.

- cables.html shows the sample cable catalog and which radios each cable fits.

- builder.html builds a channel list from checkboxes, a distance dropdown, typed plain words, or voice input where the browser offers it, and downloads the list as a CHIRP CSV file. The checkbox groups are sample repeaters, simplex calling frequencies, NOAA weather, sample public safety (receive only), and the four standard channel sets: UHF itinerant, GMRS and FRS, marine VHF, and CB. The four standard sets are receive only with transmit disabled, and the page says so in plain words next to the checkboxes.

- instructions.html gives per-model connection steps in plain text, including which cable to use and whether the radio must be on or off first.

- resources.html lists other radio programming programs and firmware — CHIRP, RT Systems, OpenGD77 CPS, Accessible GD77, and OpenRTX — with what each one is, which radios it covers, how accessible it is, and where to get it. The facts came from the VIH Radio Programming Software Options draft, checked against each project's own site. One link, the Accessible GD77 mailing list sign-up page, is marked not verified on the page because it did not load when checked.

- The data lives in three JSON files under data/: radios.json, cables.json, and services-sample.json.

- The shared code lives in assets/app.js, and the styles live in assets/style.css. There is no build step.

## How to run it locally

Any static file server works. From this folder, run `python3 -m http.server 8000` and open http://localhost:8000/ in a browser. Opening the HTML files directly from disk will not load the JSON data files in most browsers, because browsers block file reads from local pages, so use the small server. The site is also ready for GitHub Pages as-is, since it is plain HTML, CSS, JavaScript, and JSON with no build step.

## Accessibility notes

The pages use landmarks, a skip link, headings in order, and a visible label on every form control. The summary comes first on every page. Dark theme is the default because the audience is photosensitive, and a light theme toggle plus a text size control in points are in the header of every page. Display choices persist in localStorage on the user's device. Color is never the only signal. The site is built toward WCAG 2.2 AA and has not yet been independently checked, and the footer of every page says exactly that.

## Roadmap summary

The full feasibility study is in the parent folder as feasibility-study-2026-12-05.txt. The roadmap there has four phases, summarized here.

- Phase 1, static prototype: catalogs as JSON data files, a channel-list builder with checkboxes, dropdowns, and typed requests handled by simple word matching with no AI, state kept in the user's browser, CHIRP CSV export as the always-available fallback, per-model connection instructions in text, and CHIRP drivers running in the page via Pyodide writing real analog radios over WebSerial. This build covers everything in Phase 1 except the in-browser radio writing, which is the next step pending the WebCHIRP license decision.

- Phase 2, accounts and the owned data layer: accounts with call sign verification against the FCC ULS database, saved radios, channel lists, and locations per user, a services database built from ULS land-mobile data, HearHam, and user contributions, RadioReference passthrough sign-in for users who hold premium, DMR codeplug data with CPS-importable CSV export, and D-Star support through CHIRP-supported Icom models. The backend choice between Supabase and Cloudflare Workers is a Phase 2 decision.

- Phase 3, the conversational layer: AI translation of spoken or typed requests into the same structured choices the forms produce, with a mandatory human-readable confirmation before any radio write, voice input and output through the Web Speech API with the privacy facts stated to the user, per-account rate limits and abuse monitoring, the disability tier with verification, and payments, which is also the point where hosting moves off GitHub Pages to a real host.

- Phase 4, depth: more radio families tested against real hardware with a public tested-models list that says plainly which models are verified, which are driver-supported but untested by the project, and which are not supported, P25 and NXDN data preparation for scanners and CPS import, C4FM settings depth verified driver by driver, a possible commercial data license if the owned layer proves insufficient, and community contribution tools for cable and services data with review before anything reaches users.

## Sources and credit

- CHIRP project, the free radio programming software whose CSV format this prototype exports and whose drivers the next step will run in the browser: https://chirpmyradio.com/

- WebCHIRP by Jan Szumiec (HF2J/M0NIT), which proved that CHIRP's own drivers can run unmodified in a web browser via Pyodide and WebAssembly: https://webchirp.org

- The feasibility study behind this prototype, feasibility-study-2026-12-05.txt in the parent folder, holds the full source list for every claim in the roadmap.

## Version

Version 0.1.0, 2026-12-05, built 11:45 Central. TLP:WHITE.
