# Digitallica Flipbook (Flipbook Stüdyo)

A WordPress plugin that turns PDFs into page-flip flipbooks, with its own full-screen editor ("Flipbook Stüdyo").

PDF'lerden sayfa çevirme efektli flipbook üreten bir WordPress eklentisi. WordPress arayüzünden bağımsız, kendi tam ekran stüdyosu vardır.

## Features

- Upload a PDF; pages are rendered in the browser (pdf.js) and stored as images.
- Add interactive layers on pages: links (page, web, file, e-mail, phone), YouTube / Vimeo / MP4 video, audio, zoomable images.
- Table of contents, appearance settings, full-text search, page reordering and inserting (pdf-lib).
- Drafts and publishing: edits are saved to a draft and go live with "Publish".
- Public link (`/flipbook/<slug>/`), embed code, `[flipbook]` shortcode.
- Export as a standalone HTML5 ZIP or as a SCORM 1.2 / SCORM 2004 package for any LMS.
- Active / inactive flipbooks, view counts, search, filters and bulk actions.

The user interface is currently in Turkish.

## Requirements

- WordPress 6.0+
- PHP 7.4+
- Permalinks must not be set to "Plain".

## Installation

1. Download this repository as a ZIP and rename the folder inside to `digitallica-flipbook` (or clone it into `wp-content/plugins/digitallica-flipbook`).
2. In wp-admin go to Plugins > Add New > Upload Plugin, upload the ZIP and activate it.
3. Open the studio at `https://your-site/flipbook-studyo/` (log in with a WordPress account that can upload files).

## Usage

- Public page: `https://your-site/flipbook/<slug>/` (embed: `?embed=1`, start page: `?sayfa=5`)
- Shortcode: `[flipbook slug="my-book" height="640" sayfa="1"]`
- REST API (logged-in users with upload rights, `wp_rest` nonce): `/wp-json/dfb/v1/`

## Storage and security notes

- Files are stored under `wp-content/uploads/flipbooks/<slug>/`.
- The source PDF, project file and draft folder are closed to the public with `.htaccess` rules (Apache). On Nginx, add equivalent deny rules for `source.pdf`, `project.json`, `*.part`, `*.off` and the `draft/` folder.
- All write endpoints require a logged-in user with upload rights and per-book edit/delete capabilities. Uploaded attachments are limited to an allow-list of extensions and checked by file signature; HTML, PHP, script and SVG content is rejected.

## Third-party libraries

See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## License

See [LICENSE](LICENSE).
