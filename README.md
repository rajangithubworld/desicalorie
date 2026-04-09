# 🍛 DesiCalorie Tracker

**Know what's on your thali.** A beautiful, responsive web app to instantly look up calories and nutrition info for Indian food items.

![License](https://img.shields.io/badge/license-MIT-green)
![Status](https://img.shields.io/badge/status-live-brightgreen)

---

## ✨ Features

- 🔍 **Natural Language Search** — Type "2 Butter Naans" or "Paneer Tikka" and get instant results
- 🥗 **Full Nutrition Breakdown** — Calories, protein, carbs, fat, fiber, sugar & sodium
- 🎨 **Healthy India Aesthetic** — Vibrant greens & saffron orange with modern typography
- 📱 **Fully Responsive** — Looks great on mobile, tablet, and desktop
- ⚡ **Lightning Fast** — No build step, pure HTML/CSS/JS
- 💾 **Smart Caching** — Results cached in session to save API calls

---

## 🚀 Quick Start

### 1. Get Your Free API Key

1. Go to [API Ninjas](https://api-ninjas.com/)
2. Sign up for a free account
3. Navigate to **My Account → API Key**
4. Copy your API key

### 2. Configure the App

Open `js/app.js` and find this line near the top:

```javascript
const CONFIG = {
    API_KEY: 'YOUR_API_KEY_HERE',  // ← Paste your API Ninjas key here
    // ...
};
```

Replace `'YOUR_API_KEY_HERE'` with your actual key.

### 3. Run Locally

Simply open `index.html` in your browser — no server needed!

Or use a local server:
```bash
# Python
python -m http.server 8000

# Node.js
npx serve .
```

---

## 🌐 Deployment

### GitHub Pages (Recommended)

1. Push this folder to a GitHub repository
2. Go to **Settings → Pages**
3. Set Source to **main branch**, folder **/ (root)**
4. Your app is live at `https://<username>.github.io/<repo-name>/`

### Vercel

1. Install Vercel CLI: `npm i -g vercel`
2. Run `vercel` in the project directory
3. Follow the prompts — you'll get a live URL instantly

---

## 🛠️ Tech Stack

| Technology | Purpose |
|-----------|---------|
| HTML5 | Semantic structure |
| Tailwind CSS v3 (CDN) | Utility-first styling |
| Vanilla JavaScript | App logic & API integration |
| Lucide Icons | Modern icon set |
| Google Fonts (Outfit + Inter) | Typography |
| API Ninjas Nutrition API | Food & calorie data |

---

## 📁 Project Structure

```
DesiCalorie/
├── index.html          # Main application
├── css/
│   └── styles.css      # Custom styles & animations
├── js/
│   └── app.js          # Application logic
├── assets/
│   └── favicon.svg     # App icon
└── README.md           # This file
```

---

## 🔑 API Key Security Note

> ⚠️ This app runs entirely in the browser. Your API key will be visible in the source code. For personal use, this is fine (the free tier is generous). For production, consider proxying requests through a backend or serverless function.

---

## 📝 License

MIT — free to use, modify, and share.

---

Made with ❤️ in India
