# Time Waste Tracker

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Version](https://img.shields.io/badge/version-1.0.0-green.svg)
![React](https://img.shields.io/badge/react-%5E18.2.0-61DAFB.svg)
![Vite](https://img.shields.io/badge/vite-%5E5.0.0-646CFF.svg)
![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-4285F4.svg?logo=google-chrome&logoColor=white)

> A beautiful, privacy-focused Chrome Extension to help you track where your time goes. Redesigned with Apple's Human Interface Guidelines (HIG) in mind, offering a premium, native-like experience.

![Dashboard Preview](screenshots/dashboard.png)

## ✨ Features

- **Apple-Style Aesthetic**: Minimalist design, translucent materials, and refined typography (SF Pro inspired).
- **Privacy First**: All data is stored locally in your browser. No external servers, no tracking.
- **Visual Analytics**:
  - **Category Breakdown**: See exactly how much time you spend on "Productive" vs "Distracting" sites.
  - **Hourly Heatmap**: Analyze specific usage patterns by time of day.
  - **Trend Analysis**: Track your usage habits over time with interactive charts.
- **Smart Categorization**: Automatically groups domains with customizable rules.
- **Internationalization**: Full support for English and Traditional Chinese (繁體中文).
- **Export Data**: Full CSV export support for your own analysis.

## 🛠 Tech Stack

- **Frontend**: React 18, Vite
- **Styling**: Vanilla CSS (Variables & Apple Design System)
- **Charts**: Chart.js, react-chartjs-2
- **Extension**: Manifest V3, Chrome Storage API, i18next

## 📂 Project Structure

```text
TimeWasteTracker/
├── dashboard/               # React Dashboard (Vite Project)
│   ├── src/
│   │   ├── components/      # UI Components (Charts, Lists, Settings)
│   │   ├── locales/         # i18n Translation Files (en, zh-TW)
│   │   └── utils/           # Helpers & Chart Configs
│   └── index.html           # Dashboard Entry Point
├── _locales/                # Chrome Extension Localized Messages
├── icons/                   # App Icons
├── background.js            # Service Worker (Time Tracking Logic)
├── manifest.json            # Extension Manifest V3
└── popup.html               # Extension Popup UI
```

## 🚀 Installation & Development

### Prerequisites

- Node.js (v16+)
- npm or yarn

### Setup from Source

1.  **Clone the repository**

    ```bash
    git clone https://github.com/yourusername/TimeWasteTracker.git
    cd TimeWasteTracker
    ```

2.  **Install dependencies and build the dashboard**

    The dashboard is built using Vite and needs to be compiled into static assets.

    ```bash
    cd dashboard
    npm install
    npm run build
    cd ..
    ```

3.  **Load into Chrome**

    1. Open Chrome and navigate to `chrome://extensions/`.
    2. Enable **Developer mode** (toggle in the top right corner).
    3. Click **Load unpacked**.
    4. Select the root directory of this project (`TimeWasteTracker`).

## 📦 Build for Production

To create a clean zip file ready for the Chrome Web Store:

```bash
./build_extension.sh
```

This will generate `extension.zip` in the root directory.

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1.  Fork the project.
2.  Create your feature branch (`git checkout -b feature/AmazingFeature`).
3.  Commit your changes (`git commit -m 'Add some AmazingFeature'`).
4.  Push to the branch (`git push origin feature/AmazingFeature`).
5.  Open a Pull Request.

## 🔒 Privacy Policy

We take privacy seriously. This extension:

- **Does NOT** send data to any external server.
- **Does NOT** track your browsing history outside of local storage.
- **Does NOT** share your data with advertisers or third parties.
- All data is stored in `chrome.storage.local` within your browser instance.

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.
