# BigQuery Release Notes Tracker 🚀

A sleek, premium web application built to parse, track, and share release updates for Google Cloud BigQuery. The project is designed with a modern glassmorphic interface, chronological timelines, real-time search query highlighting, and an interactive tweet-composer.

---

## 🎨 Preview & UI Layout
* **Grid View**: A modern card-based grid showcasing updates with colorful, category-specific badges.
* **Timeline View**: A chronological vertical timeline showing the progression of features, announcements, and issues over time.
* **Ambient glow lights**: Floating blue and purple neon background glow elements.
* **Adaptive Theme**: Smooth dark and light modes, persisting your preference across browser reloads.

---

## ⚡ Features
* **Granular Feed Parsing**: Daily aggregated release notes from the Google Cloud RSS feed are parsed and separated into individual updates (Features, Announcements, and Issues).
* **Caching & Performance**: Feeds are automatically cached locally to ensure instant page loads and avoid rate limits on GCP endpoints.
* **Interactive Tweet Composer**:
  * Double-click cards or check selection circles to choose single or multiple release notes.
  * Preview tweets in real-time with character limits (280 bounds check), blue-highlighted hashtags/links, and direct Twitter/X Web Intent redirection.
* **Search & Filters**:
  * Real-time search with dynamically styled text-matching highlights.
  * Category quick-filters (All, Features, Announcements, Issues).

---

## 📂 Project Structure
```text
bq-release-notes/
├── app.py                  # Python Flask server & RSS feed parser
├── requirements.txt        # Python dependency manifest
├── .gitignore              # Configured workspace exclusion rules
├── README.md               # Main project documentation page
├── templates/
│   └── index.html          # Dashboard HTML skeleton & Modal DOM elements
└── static/
    ├── logo.jpg            # Generated branding logo image
    ├── css/
    │   └── style.css       # Design tokens, layouts, and animations
    └── js/
        └── main.js         # API integration, search/filter, and modal state machine
```

---

## 🛠️ Getting Started & Run Locally

### Prerequisites
* Python 3.12+ installed on your system.

### Running the Application

1. **Clone the repository**:
   ```bash
   git clone https://github.com/Harinipriya14/antigravity-event-talks-app.git
   cd antigravity-event-talks-app
   ```

2. **Set up a Virtual Environment**:
   ```bash
   # On Windows
   python -m venv venv
   .\venv\Scripts\activate
   
   # On macOS/Linux
   python3 -m venv venv
   source venv/bin/activate
   ```

3. **Install Dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

4. **Launch the Server**:
   ```bash
   python app.py
   ```

5. **Browse the Dashboard**:
   Open **[http://127.0.0.1:5000](http://127.0.0.1:5000)** in your web browser.

---

## 💻 Tech Stack
* **Backend**: Python, Flask, BeautifulSoup4, Requests
* **Frontend**: HTML5, Vanilla CSS3 (Custom Variables, Flexbox, Grid), Vanilla JavaScript (ES6)
* **API Feed Source**: [Google Cloud BigQuery Release Notes RSS Feed](https://docs.cloud.google.com/feeds/bigquery-release-notes.xml)
