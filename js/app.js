/* ============================================
   DesiCalorie Tracker — Application Logic
   Uses built-in Indian food database
   No API key required! 🎉
   ============================================ */

// ─── Configuration ───────────────────────────
const CONFIG = {
    MAX_HISTORY: 8,
    MAX_SUGGESTIONS: 6,
    FUZZY_THRESHOLD: 0.3,  // Lower = stricter matching
};

// ─── DOM Elements ────────────────────────────
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const els = {
    searchInput:    $('#search-input'),
    searchBtn:      $('#search-btn'),
    searchForm:     $('#search-form'),
    resultsArea:    $('#results-area'),
    historyList:    $('#history-list'),
    historySection: $('#history-section'),
    suggestions:    $('#suggestions-dropdown'),
};

// ─── State ───────────────────────────────────
let isLoading = false;
let searchHistory = JSON.parse(localStorage.getItem('desi_cal_history') || '[]');
let activeSuggestionIndex = -1;

// ─── Initialize ──────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    renderHistory();
    setupEventListeners();
    showWelcome();
});

function setupEventListeners() {
    // Search form submission
    els.searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        hideSuggestions();
        performSearch();
    });

    // Example chips
    $$('.chip').forEach(chip => {
        chip.addEventListener('click', () => {
            const query = chip.dataset.query;
            els.searchInput.value = query;
            els.searchInput.focus();
            hideSuggestions();
            performSearch();
        });
    });

    // Live search suggestions
    els.searchInput.addEventListener('input', () => {
        const q = els.searchInput.value.trim();
        if (q.length >= 2) {
            showSuggestions(q);
        } else {
            hideSuggestions();
        }
    });

    // Keyboard navigation for suggestions
    els.searchInput.addEventListener('keydown', (e) => {
        const items = els.suggestions?.querySelectorAll('.suggestion-item');
        if (!items || items.length === 0) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            activeSuggestionIndex = Math.min(activeSuggestionIndex + 1, items.length - 1);
            updateActiveSuggestion(items);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            activeSuggestionIndex = Math.max(activeSuggestionIndex - 1, -1);
            updateActiveSuggestion(items);
        } else if (e.key === 'Enter' && activeSuggestionIndex >= 0) {
            e.preventDefault();
            items[activeSuggestionIndex].click();
        } else if (e.key === 'Escape') {
            hideSuggestions();
        }
    });

    // Close suggestions on outside click
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-container')) {
            hideSuggestions();
        }
    });
}

// ─── Fuzzy Search Engine ─────────────────────
function searchFood(query) {
    const raw = query.trim().toLowerCase();
    if (!raw) return [];

    // Parse quantity (e.g., "2 samosas" → quantity=2, foodName="samosas")
    const parsed = parseQuery(raw);
    const searchTerm = parsed.foodName;

    // Score each food item
    const scored = INDIAN_FOOD_DB.map(food => {
        const name = food.name.toLowerCase();
        let score = 0;

        // Exact match
        if (name === searchTerm) {
            score = 100;
        }
        // Starts with
        else if (name.startsWith(searchTerm)) {
            score = 80;
        }
        // Contains full search term
        else if (name.includes(searchTerm)) {
            score = 60;
        }
        // Search term contains food name
        else if (searchTerm.includes(name)) {
            score = 55;
        }
        // Word-level matching
        else {
            const searchWords = searchTerm.split(/\s+/);
            const nameWords = name.split(/\s+/);
            let matchedWords = 0;

            searchWords.forEach(sw => {
                if (nameWords.some(nw => nw.includes(sw) || sw.includes(nw))) {
                    matchedWords++;
                }
            });

            if (matchedWords > 0) {
                score = 30 + (matchedWords / searchWords.length) * 30;
            } else {
                // Fuzzy match using Levenshtein distance
                const dist = levenshtein(searchTerm, name);
                const maxLen = Math.max(searchTerm.length, name.length);
                const similarity = 1 - (dist / maxLen);
                if (similarity > CONFIG.FUZZY_THRESHOLD) {
                    score = similarity * 25;
                }
            }
        }

        return { food, score };
    });

    // Filter and sort
    const results = scored
        .filter(s => s.score > 0)
        .sort((a, b) => b.score - a.score);

    // Apply quantity multiplier
    if (parsed.quantity !== 1 && results.length > 0) {
        return results.map(r => ({
            ...r,
            food: {
                ...r.food,
                name: `${parsed.quantity}x ${r.food.name}`,
                originalName: r.food.name,
                serving: `${parsed.quantity} × ${r.food.serving}`,
                calories:  +(r.food.calories * parsed.quantity).toFixed(1),
                protein:   +(r.food.protein * parsed.quantity).toFixed(1),
                carbs:     +(r.food.carbs * parsed.quantity).toFixed(1),
                fat:       +(r.food.fat * parsed.quantity).toFixed(1),
                fiber:     +(r.food.fiber * parsed.quantity).toFixed(1),
                sugar:     +(r.food.sugar * parsed.quantity).toFixed(1),
                sodium:    +(r.food.sodium * parsed.quantity).toFixed(1),
                quantity:  parsed.quantity,
            }
        }));
    }

    return results;
}

function parseQuery(raw) {
    // Match patterns like "2 samosas", "3x roti", "half chapati"
    const qtyMatch = raw.match(/^(\d+\.?\d*)\s*[x×]?\s+(.+)/i);
    const halfMatch = raw.match(/^half\s+(.+)/i);
    const quarterMatch = raw.match(/^quarter\s+(.+)/i);

    if (qtyMatch) {
        return { quantity: parseFloat(qtyMatch[1]), foodName: qtyMatch[2].trim() };
    }
    if (halfMatch) {
        return { quantity: 0.5, foodName: halfMatch[1].trim() };
    }
    if (quarterMatch) {
        return { quantity: 0.25, foodName: quarterMatch[1].trim() };
    }

    // Handle plurals simply: "samosas" → "samosa", "rotis" → "roti"
    let foodName = raw;
    if (foodName.endsWith('s') && !foodName.endsWith('ss') && !foodName.endsWith('chaas')) {
        // Check if singular form exists
        const singular = foodName.slice(0, -1);
        if (INDIAN_FOOD_DB.some(f => f.name.toLowerCase() === singular)) {
            foodName = singular;
        }
    }

    return { quantity: 1, foodName };
}

// Levenshtein distance for fuzzy matching
function levenshtein(a, b) {
    const m = a.length, n = b.length;
    const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
        for (let j = 1; j <= n; j++) {
            dp[i][j] = a[i - 1] === b[j - 1]
                ? dp[i - 1][j - 1]
                : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
        }
    }
    return dp[m][n];
}

// ─── Search ──────────────────────────────────
function performSearch() {
    const query = els.searchInput.value.trim();
    
    if (!query) {
        shakeInput();
        return;
    }

    if (isLoading) return;
    isLoading = true;

    // Brief animation delay for UX
    showLoading();

    setTimeout(() => {
        const results = searchFood(query);
        
        if (results.length > 0) {
            const topResult = results[0].food;
            addToHistory(query, topResult.calories);
            renderResults(results.slice(0, 5), query); // Top 5 matches
        } else {
            renderNoResults(query);
        }

        isLoading = false;
    }, 400); // Small delay for loading animation
}

// ─── Suggestions Dropdown ────────────────────
function showSuggestions(query) {
    const results = searchFood(query);
    activeSuggestionIndex = -1;

    if (results.length === 0) {
        hideSuggestions();
        return;
    }

    const top = results.slice(0, CONFIG.MAX_SUGGESTIONS);
    
    els.suggestions.innerHTML = top.map((r, i) => `
        <div class="suggestion-item ${i === activeSuggestionIndex ? 'active' : ''}" 
             data-name="${escapeHtml(r.food.originalName || r.food.name)}"
             role="option" tabindex="-1">
            <span class="suggestion-name">${highlightMatch(r.food.originalName || r.food.name, query)}</span>
            <span class="suggestion-cal">${Math.round(r.food.calories)} kcal</span>
        </div>
    `).join('');

    // Add click handlers
    els.suggestions.querySelectorAll('.suggestion-item').forEach(item => {
        item.addEventListener('click', () => {
            els.searchInput.value = item.dataset.name;
            hideSuggestions();
            performSearch();
        });
    });

    els.suggestions.classList.add('visible');
}

function hideSuggestions() {
    if (els.suggestions) {
        els.suggestions.classList.remove('visible');
        activeSuggestionIndex = -1;
    }
}

function updateActiveSuggestion(items) {
    items.forEach((item, i) => {
        item.classList.toggle('active', i === activeSuggestionIndex);
    });
    if (activeSuggestionIndex >= 0) {
        els.searchInput.value = items[activeSuggestionIndex].dataset.name;
    }
}

function highlightMatch(name, query) {
    const idx = name.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) return escapeHtml(name);
    const before = name.slice(0, idx);
    const match = name.slice(idx, idx + query.length);
    const after = name.slice(idx + query.length);
    return `${escapeHtml(before)}<strong style="color: var(--green-deep);">${escapeHtml(match)}</strong>${escapeHtml(after)}`;
}

// ─── Render Results ──────────────────────────
function renderResults(results, query) {
    resetSearchBtn();

    let html = '';

    // Primary result (best match)
    const primary = results[0].food;
    html += renderPrimaryCard(primary);

    // Other matches (if any)
    if (results.length > 1) {
        html += `
        <div style="margin-top: 20px; margin-bottom: 12px;">
            <p style="font-size: 0.82rem; font-weight: 600; color: var(--gray-soft); text-transform: uppercase; letter-spacing: 0.8px; font-family: 'Outfit', sans-serif;">
                Other Matches
            </p>
        </div>
        `;
        results.slice(1).forEach((r, i) => {
            html += renderCompactCard(r.food, i);
        });
    }

    els.resultsArea.innerHTML = html;
    els.resultsArea.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function renderPrimaryCard(item) {
    const displayName = item.originalName || item.name;
    const qtyLabel = item.quantity ? `${item.quantity} × ` : '';
    
    return `
    <div class="result-card" style="margin-bottom: 16px;">
        <div class="result-card-header">
            <div style="display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 12px;">
                <div>
                    <h3 style="font-family: 'Outfit', sans-serif; font-weight: 700; font-size: 1.4rem; color: var(--charcoal); text-transform: capitalize;">
                        ${item.quantity ? `<span style="color: var(--orange-saffron);">${item.quantity}×</span> ` : ''}${escapeHtml(item.originalName || item.name)}
                    </h3>
                    <div class="serving-info" style="margin-top: 10px;">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z"/><line x1="6" y1="17" x2="18" y2="17"/></svg>
                        ${escapeHtml(item.serving)}
                    </div>
                </div>
                <div class="calorie-badge">
                    ${Math.round(item.calories)} <span class="unit">kcal</span>
                </div>
            </div>
        </div>
        <div class="result-card-body">
            <div class="nutrition-grid">
                ${nutrientItem(item.protein, 'Protein', 'g', '#1B5E20')}
                ${nutrientItem(item.carbs, 'Carbs', 'g', '#FF6F00')}
                ${nutrientItem(item.fat, 'Fat', 'g', '#E53935')}
                ${nutrientItem(item.fiber, 'Fiber', 'g', '#2E7D32')}
                ${nutrientItem(item.sugar, 'Sugar', 'g', '#F57C00')}
                ${nutrientItem(item.sodium, 'Sodium', 'mg', '#5D4037')}
            </div>
        </div>
    </div>
    `;
}

function renderCompactCard(item, index) {
    const delay = (index + 1) * 80;
    return `
    <div class="result-card" style="animation-delay: ${delay}ms; margin-bottom: 10px; cursor: pointer;" onclick="selectCompactResult('${escapeHtml(item.originalName || item.name)}')">
        <div class="result-card-body" style="padding: 16px 22px;">
            <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
                <div>
                    <h4 style="font-family: 'Outfit', sans-serif; font-weight: 600; font-size: 1.05rem; color: var(--charcoal); text-transform: capitalize;">
                        ${escapeHtml(item.originalName || item.name)}
                    </h4>
                    <p style="font-size: 0.78rem; color: var(--gray-soft); margin-top: 2px;">${escapeHtml(item.serving)}</p>
                </div>
                <div style="display: flex; align-items: center; gap: 16px;">
                    <div style="text-align: center;">
                        <span style="font-family: 'Outfit'; font-weight: 700; font-size: 1.15rem; color: var(--orange-saffron);">${Math.round(item.calories)}</span>
                        <span style="font-size: 0.72rem; color: var(--gray-soft); display: block;">kcal</span>
                    </div>
                    <div style="text-align: center;">
                        <span style="font-family: 'Outfit'; font-weight: 600; font-size: 0.95rem; color: var(--green-deep);">${formatNumber(item.protein)}g</span>
                        <span style="font-size: 0.72rem; color: var(--gray-soft); display: block;">protein</span>
                    </div>
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--gray-soft)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="opacity: 0.5;"><polyline points="9 18 15 12 9 6"/></svg>
                </div>
            </div>
        </div>
    </div>
    `;
}

function nutrientItem(value, label, unit, color) {
    return `
    <div class="nutrient-item">
        <span class="nutrient-value" style="color: ${color};">${formatNumber(value)}${unit}</span>
        <span class="nutrient-label">${label}</span>
    </div>
    `;
}

function selectCompactResult(name) {
    els.searchInput.value = name;
    performSearch();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ─── Loading State ───────────────────────────
function showLoading() {
    els.resultsArea.innerHTML = `
    <div class="result-card" style="animation: none;">
        <div class="result-card-header" style="background: #F5F5F5;">
            <div style="display: flex; align-items: center; justify-content: space-between;">
                <div>
                    <div class="skeleton skeleton-title"></div>
                    <div class="skeleton" style="width: 100px; height: 16px; border-radius: 999px;"></div>
                </div>
                <div class="skeleton skeleton-badge"></div>
            </div>
        </div>
        <div class="result-card-body">
            <div class="nutrition-grid">
                ${'<div class="skeleton skeleton-grid-item"></div>'.repeat(6)}
            </div>
        </div>
    </div>
    `;

    els.searchBtn.innerHTML = '<div class="spinner"></div>';
}

// ─── Welcome State ───────────────────────────
function showWelcome() {
    const totalItems = INDIAN_FOOD_DB.length;
    els.resultsArea.innerHTML = `
    <div class="result-card" style="border: none; box-shadow: none; background: transparent; text-align: center;">
        <div class="result-card-body empty-state" style="padding: 32px 24px;">
            <span class="empty-state-icon">🥘</span>
            <h3 style="font-family: 'Outfit', sans-serif; font-weight: 700; font-size: 1.15rem; color: var(--charcoal); margin-bottom: 8px;">
                Search ${totalItems}+ Indian Dishes
            </h3>
            <p style="color: var(--gray-soft); font-size: 0.9rem; max-width: 380px; margin: 0 auto;">
                Type a food name above to get instant nutrition info.<br>
                Try quantities like "<strong>2 Samosas</strong>" or "<strong>3 Rotis</strong>"!
            </p>
            <div style="display: flex; justify-content: center; gap: 24px; margin-top: 20px; flex-wrap: wrap;">
                <div style="text-align: center;">
                    <span style="font-family: 'Outfit'; font-weight: 800; font-size: 1.5rem; color: var(--green-deep);">0</span>
                    <span style="font-size: 0.75rem; color: var(--gray-soft); display: block; text-transform: uppercase; letter-spacing: 0.5px;">API Keys Needed</span>
                </div>
                <div style="text-align: center;">
                    <span style="font-family: 'Outfit'; font-weight: 800; font-size: 1.5rem; color: var(--orange-saffron);">${totalItems}+</span>
                    <span style="font-size: 0.75rem; color: var(--gray-soft); display: block; text-transform: uppercase; letter-spacing: 0.5px;">Indian Dishes</span>
                </div>
                <div style="text-align: center;">
                    <span style="font-family: 'Outfit'; font-weight: 800; font-size: 1.5rem; color: var(--green-vibrant);">⚡</span>
                    <span style="font-size: 0.75rem; color: var(--gray-soft); display: block; text-transform: uppercase; letter-spacing: 0.5px;">Instant Results</span>
                </div>
            </div>
        </div>
    </div>
    `;
}

// ─── No Results ──────────────────────────────
function renderNoResults(query) {
    resetSearchBtn();

    // Get some random suggestions
    const randomFoods = INDIAN_FOOD_DB
        .sort(() => Math.random() - 0.5)
        .slice(0, 4);

    els.resultsArea.innerHTML = `
    <div class="result-card" style="text-align: center;">
        <div class="result-card-body empty-state">
            <span class="empty-state-icon">🤔</span>
            <h3 style="font-family: 'Outfit', sans-serif; font-weight: 600; font-size: 1.15rem; margin-bottom: 8px;">
                Couldn't find "${escapeHtml(query)}"
            </h3>
            <p style="color: var(--gray-soft); font-size: 0.9rem; margin-bottom: 20px;">
                Try a different spelling or pick one of these:
            </p>
            <div style="display: flex; flex-wrap: wrap; gap: 8px; justify-content: center;">
                ${randomFoods.map(f => 
                    `<button class="chip" onclick="document.getElementById('search-input').value='${f.name}';performSearch();" type="button">${f.name}</button>`
                ).join('')}
            </div>
        </div>
    </div>
    `;
}

// ─── Search History ──────────────────────────
function addToHistory(query, calories) {
    searchHistory = searchHistory.filter(h => h.query.toLowerCase() !== query.toLowerCase());
    searchHistory.unshift({ query, calories, timestamp: Date.now() });
    searchHistory = searchHistory.slice(0, CONFIG.MAX_HISTORY);
    localStorage.setItem('desi_cal_history', JSON.stringify(searchHistory));
    renderHistory();
}

function renderHistory() {
    if (!searchHistory.length) {
        els.historySection.style.display = 'none';
        return;
    }

    els.historySection.style.display = 'block';
    els.historyList.innerHTML = searchHistory.map(h => `
        <div class="history-item" onclick="searchFromHistory('${escapeHtml(h.query)}')" role="button" tabindex="0">
            <span style="text-transform: capitalize;">${escapeHtml(h.query)}</span>
            <span class="history-calories">${Math.round(h.calories)} kcal</span>
        </div>
    `).join('');
}

function searchFromHistory(query) {
    els.searchInput.value = query;
    hideSuggestions();
    performSearch();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function clearHistory() {
    searchHistory = [];
    localStorage.removeItem('desi_cal_history');
    renderHistory();
}

// ─── Utilities ───────────────────────────────
function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function formatNumber(num) {
    if (num === undefined || num === null) return '0';
    return Number(num).toFixed(1);
}

function resetSearchBtn() {
    els.searchBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;
}

function shakeInput() {
    els.searchInput.style.animation = 'none';
    els.searchInput.offsetHeight; // Trigger reflow
    els.searchInput.style.animation = 'shake 0.4s ease';
    els.searchInput.style.borderColor = '#E53935';
    setTimeout(() => {
        els.searchInput.style.borderColor = '';
        els.searchInput.style.animation = '';
    }, 600);
}

// Add shake animation dynamically
const shakeStyle = document.createElement('style');
shakeStyle.textContent = `
@keyframes shake {
    0%, 100% { transform: translateX(0); }
    20% { transform: translateX(-8px); }
    40% { transform: translateX(8px); }
    60% { transform: translateX(-4px); }
    80% { transform: translateX(4px); }
}`;
document.head.appendChild(shakeStyle);

// Make functions globally accessible
window.performSearch = performSearch;
window.searchFromHistory = searchFromHistory;
window.clearHistory = clearHistory;
window.selectCompactResult = selectCompactResult;
