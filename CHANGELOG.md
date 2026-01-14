# Changelog

All notable changes to the "Time Waste Tracker" project will be documented in this file.

## [1.0.0] - 2026-01-14
### Added
- **StreamGraph Visualization**: Replaced the static stacked bar chart with a dynamic, interactive StreamGraph using D3.js for better trend visualization.
- **Subdomain Grouping & Inheritance**: 
  - Subdomains (e.g., `search.bilibili.com`) now automatically inherit the category of their main domain (`bilibili.com`).
  - Added `getMainDomain` utility to robustly handle various TLDs.
- **Accordion UI**:
  - Dashboard now groups subdomains under their main domain using an expandable Accordion component.
  - Popup aggregates time by main domain and displays a badge for subdomain counts.
- **Internationalization (i18n) Improvements**:
  - Implemented dynamic browser tab titles that change based on the selected language and current page.
  - Added `popup-i18n.js` to synchronize Popup language settings with the Dashboard (using `localStorage`).

### Changed
- **Popup UI**: Simplified the domain list to show aggregated time by main domain, reducing clutter from multiple subdomains.
- **Chart Interactions**: Improved tooltip behavior in charts; tooltips now reliably disappear when the mouse leaves the chart area.
- **UI Localization**: Localized "Time Tracker" and "Version" strings in the dashboard sidebar to support both English and Traditional Chinese.
- **Codebase Maintenance**: Translated all Chinese comments to English across core files (`popup.js`, `storage.js`, `categoryManager.js`, etc.) for better maintainability.
- **Brand Unification**: Renamed application to "Time Waste Tracker" (English) and "時間去哪了" (Chinese) across all platforms.
- **Icon Update**: Updated extension and dashboard icons to a new transparent, Apple-style design.
- **Popup UI**: Refactored popup header to support image logo and improved alignment.

### Fixed
- Fixed an issue where the popup language would not persist or sync with the dashboard language setting.
- Fixed chart tooltip "stuck" issue on mouse leave.
- Fixed transparency issues with extension icons.
- Resolved naming inconsistencies in locale files.