/**
 * app.js - Main Application Module
 * Orchestrates all modules: API, Player, Recorder, Favorites, I18n
 */

const App = (() => {
    // State
    let countries = [];
    let currentStations = [];
    let currentCountry = null;
    let currentView = 'countries'; // 'countries', 'stations', 'favorites', 'genres'
    let stationOffset = 0;
    let isLoadingMore = false;
    let currentTheme = localStorage.getItem('radio_theme') || 'dark';

    // Country code to flag SVG helper using reliable source
    function countryFlag(countryCode) {
        if (!countryCode || countryCode.length !== 2) return '<span class="flag-fallback">🌍</span>';
        const code = countryCode.toUpperCase();
        return `<img src="https://purecatamphetamine.github.io/country-flag-icons/3x2/${code}.svg" alt="${countryCode}" class="flag-img" onerror="this.style.display='none'; this.insertAdjacentHTML('afterend','<span class=\\'flag-fallback\\'>🌍</span>')">`;
    }

    /**
     * Initialize the application
     */
    async function init() {
        // Initialize theme
        setTheme(currentTheme);

        // Initialize language
        I18n.setLanguage(I18n.getLang());

        // Initialize player
        Player.init();

        // Set initial volume UI
        const volSlider = document.getElementById('volume-slider');
        if (volSlider) {
            volSlider.value = Player.getVolume() * 100;
        }

        // Bind event listeners
        bindEvents();

        // Load initial data
        await loadCountries();

        // Show initial view
        showTopStations();

        // Update favorites count badge
        updateFavoritesBadge();
    }

    /**
     * Bind all UI event listeners
     */
    function bindEvents() {
        // Search input
        const searchInput = document.getElementById('search-input');
        let searchTimeout;
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                clearTimeout(searchTimeout);
                searchTimeout = setTimeout(() => {
                    const query = e.target.value.trim();
                    if (query.length >= 2) {
                        searchStations(query);
                    } else if (query.length === 0) {
                        if (currentView === 'favorites') {
                            showFavorites();
                        } else {
                            showTopStations();
                        }
                    }
                }, 400);
            });

            searchInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    const query = e.target.value.trim();
                    if (query.length >= 1) {
                        searchStations(query);
                    }
                }
            });
        }

        // Country search/filter
        const countryFilter = document.getElementById('country-filter');
        if (countryFilter) {
            countryFilter.addEventListener('input', (e) => {
                filterCountryList(e.target.value.trim());
            });
        }

        // Play/Stop button
        const playBtn = document.getElementById('btn-play');
        if (playBtn) {
            playBtn.addEventListener('click', () => Player.toggle());
        }

        const stopBtn = document.getElementById('btn-stop');
        if (stopBtn) {
            stopBtn.addEventListener('click', () => Player.stop());
        }

        // Volume slider
        const volSlider = document.getElementById('volume-slider');
        if (volSlider) {
            volSlider.addEventListener('input', (e) => {
                Player.setVolume(e.target.value / 100);
            });
        }

        // Volume icon click (mute toggle)
        const volIcon = document.getElementById('volume-icon');
        let previousVolume = Player.getVolume();
        if (volIcon) {
            volIcon.addEventListener('click', () => {
                if (Player.getVolume() > 0) {
                    previousVolume = Player.getVolume();
                    Player.setVolume(0);
                } else {
                    Player.setVolume(previousVolume || 0.8);
                }
            });
        }

        // Record button
        const recBtn = document.getElementById('btn-record');
        if (recBtn) {
            recBtn.addEventListener('click', () => Recorder.toggleRecording());
        }

        // Theme buttons
        document.querySelectorAll('[data-theme]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const theme = e.currentTarget.dataset.theme;
                setTheme(theme);
            });
        });

        // Language toggle
        const langBtn = document.getElementById('btn-language');
        if (langBtn) {
            langBtn.addEventListener('click', () => {
                const newLang = I18n.toggleLanguage();
                updateLangButtonUI(newLang);
                // Re-render current view to update translations
                if (currentView === 'favorites') {
                    showFavorites();
                } else if (currentView === 'stations' && currentCountry) {
                    renderStations(currentStations);
                } else if (currentView === 'developer') {
                    showDeveloper();
                }
                // Re-filter country list
                renderCountryList(countries);
            });
        }

        // Sidebar navigation
        const navFavorites = document.getElementById('nav-favorites');
        if (navFavorites) {
            navFavorites.addEventListener('click', () => {
                showFavorites();
                setActiveNav('nav-favorites');
            });
        }

        const navCountries = document.getElementById('nav-countries');
        if (navCountries) {
            navCountries.addEventListener('click', () => {
                currentView = 'countries';
                showTopStations();
                setActiveNav('nav-countries');
            });
        }

        const navGenres = document.getElementById('nav-genres');
        if (navGenres) {
            navGenres.addEventListener('click', () => {
                showGenres();
                setActiveNav('nav-genres');
            });
        }

        const navDeveloper = document.getElementById('nav-developer');
        if (navDeveloper) {
            navDeveloper.addEventListener('click', () => {
                showDeveloper();
                setActiveNav('nav-developer');
            });
        }

        // Load More button
        const loadMoreBtn = document.getElementById('btn-load-more');
        if (loadMoreBtn) {
            loadMoreBtn.addEventListener('click', () => loadMoreStations());
        }

        // Mobile sidebar toggle
        const sidebarToggle = document.getElementById('sidebar-toggle');
        if (sidebarToggle) {
            sidebarToggle.addEventListener('click', () => {
                document.getElementById('sidebar').classList.toggle('open');
            });
        }

        // Close sidebar on overlay click (mobile)
        const sidebarOverlay = document.getElementById('sidebar-overlay');
        if (sidebarOverlay) {
            sidebarOverlay.addEventListener('click', () => {
                document.getElementById('sidebar').classList.remove('open');
            });
        }
    }

    // ---- Data Loading ----

    /**
     * Load countries from API and render the sidebar list
     */
    async function loadCountries() {
        showCountryLoading(true);
        try {
            countries = await RadioAPI.getCountries();
            renderCountryList(countries);
        } catch (error) {
            console.error('Failed to load countries:', error);
            showToast(I18n.t('errorLoading'), 'error');
        } finally {
            showCountryLoading(false);
        }
    }

    /**
     * Load stations for a specific country
     * @param {string} countryCode - ISO country code
     * @param {string} countryName - Country name for display
     */
    async function loadStationsByCountry(countryCode, countryName) {
        currentCountry = { code: countryCode, name: countryName };
        currentView = 'stations';
        stationOffset = 0;

        // Update header
        const header = document.getElementById('content-header');
        if (header) {
            header.parentElement.style.display = 'flex';
            header.innerHTML = `<span class="content-flag">${countryFlag(countryCode)}</span> ${countryName}`;
        }

        showStationLoading(true);
        try {
            currentStations = await RadioAPI.getStationsByCountry(countryCode, 50, 0);
            stationOffset = currentStations.length;
            renderStations(currentStations);
            showLoadMoreButton(currentStations.length >= 50);
        } catch (error) {
            console.error('Failed to load stations:', error);
            showToast(I18n.t('errorLoading'), 'error');
            renderStations([]);
        } finally {
            showStationLoading(false);
        }

        // Close mobile sidebar
        document.getElementById('sidebar')?.classList.remove('open');
    }

    /**
     * Load more stations (pagination)
     */
    async function loadMoreStations() {
        if (isLoadingMore || !currentCountry) return;
        isLoadingMore = true;

        const btn = document.getElementById('btn-load-more');
        if (btn) btn.classList.add('loading');

        try {
            const moreStations = await RadioAPI.getStationsByCountry(
                currentCountry.code, 50, stationOffset
            );
            stationOffset += moreStations.length;
            currentStations = [...currentStations, ...moreStations];
            appendStations(moreStations);
            showLoadMoreButton(moreStations.length >= 50);
        } catch (error) {
            console.error('Failed to load more stations:', error);
        } finally {
            isLoadingMore = false;
            if (btn) btn.classList.remove('loading');
        }
    }

    /**
     * Show top/popular stations
     */
    async function showTopStations() {
        currentView = 'countries';
        currentCountry = null;
        stationOffset = 0;

        const header = document.getElementById('content-header');
        if (header) {
            header.parentElement.style.display = 'flex';
            header.innerHTML = `<i class="fas fa-fire"></i> <span data-i18n="topStations">${I18n.t('topStations')}</span>`;
        }

        showStationLoading(true);
        try {
            currentStations = await RadioAPI.getTopStations(50);
            renderStations(currentStations);
            showLoadMoreButton(false);
        } catch (error) {
            console.error('Failed to load top stations:', error);
            showToast(I18n.t('errorLoading'), 'error');
            renderStations([]);
        } finally {
            showStationLoading(false);
        }
    }

    /**
     * Search stations globally
     * @param {string} query - Search term
     */
    async function searchStations(query) {
        currentView = 'search';
        stationOffset = 0;

        const header = document.getElementById('content-header');
        if (header) {
            header.parentElement.style.display = 'flex';
            header.innerHTML = `<i class="fas fa-search"></i> "${query}"`;
        }

        showStationLoading(true);
        try {
            currentStations = await RadioAPI.searchStations(query, 60);
            renderStations(currentStations);
            showLoadMoreButton(false);
        } catch (error) {
            console.error('Search failed:', error);
            showToast(I18n.t('errorLoading'), 'error');
            renderStations([]);
        } finally {
            showStationLoading(false);
        }
    }

    /**
     * Show favorites view
     */
    function showFavorites() {
        currentView = 'favorites';
        currentCountry = null;
        hideDeveloperView();

        const header = document.getElementById('content-header');
        if (header) {
            header.parentElement.style.display = 'flex'; // Ensure main content is visible
            header.innerHTML = `<i class="fas fa-heart"></i> <span data-i18n="favorites">${I18n.t('favorites')}</span>`;
        }

        const favStations = Favorites.getAll();
        currentStations = favStations;
        renderStations(favStations, true);
        showLoadMoreButton(false);
    }

    /**
     * Show Developer Info view
    /**
     * Show Developer Info view
     */
    function showDeveloper() {
        currentView = 'developer';
        currentCountry = null;
        stationOffset = 0;

        // Hide normal views
        document.getElementById('content-header').style.display = 'none';
        document.getElementById('stations-grid').style.display = 'none';
        document.getElementById('stations-loading').style.display = 'none';
        document.getElementById('btn-load-more').style.display = 'none';
        
        // Show developer view
        const devView = document.getElementById('developer-view');
        if (devView) {
            devView.style.display = 'flex';
        }

        // Hide load more
        showLoadMoreButton(false);
        showStationLoading(false);
        
        // Close sidebar on mobile
        document.getElementById('sidebar')?.classList.remove('open');
    }

    /**
     * Hide Developer Info view
     */
    function hideDeveloperView() {
        const devView = document.getElementById('developer-view');
        if (devView) devView.style.display = 'none';
        
        document.getElementById('content-header').style.display = 'flex';
        document.getElementById('stations-grid').style.display = 'grid';
        document.getElementById('btn-load-more').style.display = 'flex';
    }

    /**
     * Show genres/tags view
     */
    async function showGenres() {
        currentView = 'genres';
        currentCountry = null;

        const header = document.getElementById('content-header');
        if (header) {
            header.parentElement.style.display = 'flex';
            header.innerHTML = `<i class="fas fa-music"></i> <span data-i18n="popularGenres">${I18n.t('popularGenres')}</span>`;
        }

        showStationLoading(true);
        try {
            const tags = await RadioAPI.getTopTags(40);
            renderGenres(tags);
        } catch (error) {
            console.error('Failed to load genres:', error);
            showToast(I18n.t('errorLoading'), 'error');
        } finally {
            showStationLoading(false);
        }
    }

    /**
     * Load stations for a genre/tag
     * @param {string} tag - Genre tag
     */
    async function loadStationsByGenre(tag) {
        currentView = 'stations';
        currentCountry = null;

        const header = document.getElementById('content-header');
        if (header) {
            header.parentElement.style.display = 'flex';
            header.innerHTML = `<i class="fas fa-music"></i> ${tag}`;
        }

        showStationLoading(true);
        try {
            currentStations = await RadioAPI.getStationsByTag(tag, 50);
            renderStations(currentStations);
            showLoadMoreButton(false);
        } catch (error) {
            console.error('Failed to load genre stations:', error);
            showToast(I18n.t('errorLoading'), 'error');
            renderStations([]);
        } finally {
            showStationLoading(false);
        }
    }

    // ---- Rendering Functions ----

    /**
     * Render country list in sidebar
     * @param {Array} countryList - Array of country objects
     */
    function renderCountryList(countryList) {
        const container = document.getElementById('country-list');
        if (!container) return;

        container.innerHTML = '';
        countryList.forEach(country => {
            const item = document.createElement('div');
            item.className = 'country-item';
            item.dataset.code = country.iso_3166_1;

            item.innerHTML = `
                <span class="country-flag">${countryFlag(country.iso_3166_1)}</span>
                <span class="country-name">${country.name}</span>
                <span class="country-count">${country.stationcount}</span>
            `;
            item.addEventListener('click', () => {
                loadStationsByCountry(country.iso_3166_1, country.name);
                // Highlight active country
                container.querySelectorAll('.country-item').forEach(c => c.classList.remove('active'));
                item.classList.add('active');
            });
            container.appendChild(item);
        });
    }

    /**
     * Filter country list based on search input
     * @param {string} query - Filter text
     */
    function filterCountryList(query) {
        if (!query) {
            renderCountryList(countries);
            return;
        }
        const filtered = countries.filter(c =>
            c.name.toLowerCase().includes(query.toLowerCase())
        );
        renderCountryList(filtered);
    }

    /**
     * Render station cards in the main content area
     * @param {Array} stations - Array of station objects
     * @param {boolean} isFavView - Whether showing favorites view
     */
    function renderStations(stations, isFavView = false) {
        const grid = document.getElementById('stations-grid');
        if (!grid) return;

        if (stations.length === 0) {
            grid.innerHTML = `
                <div class="empty-state">
                    <i class="fas ${isFavView ? 'fa-heart-broken' : 'fa-broadcast-tower'}"></i>
                    <p>${isFavView ? I18n.t('noFavorites') : I18n.t('noStations')}</p>
                </div>
            `;
            return;
        }

        grid.innerHTML = '';
        stations.forEach((station, index) => {
            grid.appendChild(createStationCard(station, index));
        });
    }

    /**
     * Append more station cards (for pagination)
     * @param {Array} stations - Additional station objects
     */
    function appendStations(stations) {
        const grid = document.getElementById('stations-grid');
        if (!grid) return;

        const startIndex = grid.children.length;
        stations.forEach((station, index) => {
            grid.appendChild(createStationCard(station, startIndex + index));
        });
    }

    /**
     * Create a single station card element
     * @param {object} station - Station data
     * @param {number} index - Card index for staggered animation
     * @returns {HTMLElement}
     */
    function createStationCard(station, index) {
        const card = document.createElement('div');
        card.className = 'station-card';
        card.dataset.stationId = station.stationuuid;
        card.style.animationDelay = `${Math.min(index * 0.05, 1)}s`;

        // Check if currently playing
        const currentStation = Player.getCurrentStation();
        if (currentStation && currentStation.stationuuid === station.stationuuid && Player.getIsPlaying()) {
            card.classList.add('active');
        }

        const isFav = Favorites.isFavorite(station.stationuuid);
        const tags = station.tags ? station.tags.split(',').slice(0, 3).map(t => t.trim()).filter(Boolean) : [];

        card.innerHTML = `
            <div class="station-card-header">
                <div class="station-logo">
                    ${station.favicon && station.favicon.trim()
                ? `<img src="${station.favicon}" alt="${station.name}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                           <div class="station-logo-fallback" style="display:none"><i class="fas fa-broadcast-tower"></i></div>`
                : `<div class="station-logo-fallback"><i class="fas fa-broadcast-tower"></i></div>`
            }
                </div>
                <button class="btn-fav ${isFav ? 'active' : ''}" title="${isFav ? I18n.t('removeFavorite') : I18n.t('addFavorite')}"
                    data-station-id="${station.stationuuid}">
                    <i class="${isFav ? 'fas' : 'far'} fa-heart"></i>
                </button>
            </div>
            <div class="station-card-body" title="${I18n.t('clickToPlay')}">
                <h3 class="station-name">${station.name}</h3>
                <p class="station-country">
                    ${station.countrycode ? countryFlag(station.countrycode) : '🌍'}
                    ${station.country || ''}
                </p>
                ${tags.length > 0 ? `
                    <div class="station-tags">
                        ${tags.map(tag => `<span class="tag">${tag}</span>`).join('')}
                    </div>
                ` : ''}
                ${station.bitrate ? `
                    <p class="station-bitrate">
                        <i class="fas fa-signal"></i> ${station.bitrate} ${I18n.t('kbps')}
                    </p>
                ` : ''}
            </div>
            <div class="station-card-play">
                <div class="play-overlay">
                    <i class="fas fa-play"></i>
                </div>
            </div>
        `;

        // Play on card click
        card.querySelector('.station-card-body').addEventListener('click', () => {
            Player.play(station);
        });
        card.querySelector('.station-card-play').addEventListener('click', () => {
            Player.play(station);
        });

        // Favorite toggle
        card.querySelector('.btn-fav').addEventListener('click', (e) => {
            e.stopPropagation();
            const nowFav = Favorites.toggle(station);
            const favBtn = card.querySelector('.btn-fav');
            favBtn.classList.toggle('active', nowFav);
            favBtn.querySelector('i').className = nowFav ? 'fas fa-heart' : 'far fa-heart';
            updateFavoritesBadge();

            // If in favorites view, re-render
            if (currentView === 'favorites') {
                showFavorites();
            }
        });

        return card;
    }

    /**
     * Render genres/tags grid
     * @param {Array} tags - Array of tag objects
     */
    function renderGenres(tags) {
        const grid = document.getElementById('stations-grid');
        if (!grid) return;

        grid.innerHTML = '';

        // Genre icons mapping
        const genreIcons = {
            'pop': 'fa-star', 'rock': 'fa-guitar', 'jazz': 'fa-music',
            'classical': 'fa-violin', 'electronic': 'fa-bolt', 'hip hop': 'fa-microphone',
            'country': 'fa-hat-cowboy', 'blues': 'fa-guitar', 'reggae': 'fa-peace',
            'metal': 'fa-skull', 'folk': 'fa-banjo', 'r&b': 'fa-compact-disc',
            'latin': 'fa-fire', 'dance': 'fa-shoe-prints', 'ambient': 'fa-cloud',
            'news': 'fa-newspaper', 'talk': 'fa-comment', 'sports': 'fa-futbol',
            'religious': 'fa-pray', 'oldies': 'fa-record-vinyl',
        };

        // Beautiful gradient colors for genre cards
        const gradients = [
            'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
            'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
            'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
            'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
            'linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)',
            'linear-gradient(135deg, #fccb90 0%, #d57eeb 100%)',
            'linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)',
            'linear-gradient(135deg, #f5576c 0%, #ff7eb3 100%)',
            'linear-gradient(135deg, #0250c5 0%, #d43f8d 100%)',
        ];

        tags.forEach((tag, index) => {
            const card = document.createElement('div');
            card.className = 'genre-card';
            card.style.background = gradients[index % gradients.length];
            card.style.animationDelay = `${index * 0.05}s`;

            const iconClass = genreIcons[tag.name.toLowerCase()] || 'fa-music';

            card.innerHTML = `
                <i class="fas ${iconClass} genre-icon"></i>
                <h3 class="genre-name">${tag.name}</h3>
                <p class="genre-count">${tag.stationcount} ${I18n.t('stations')}</p>
            `;

            card.addEventListener('click', () => {
                loadStationsByGenre(tag.name);
            });

            grid.appendChild(card);
        });
    }

    // ---- UI Helpers ----

    /**
     * Set active navigation item
     * @param {string} navId - ID of the nav element
     */
    function setActiveNav(navId) {
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
        const el = document.getElementById(navId);
        if (el) el.classList.add('active');
    }

    /**
     * Update favorites badge count
     */
    function updateFavoritesBadge() {
        const badge = document.getElementById('fav-badge');
        const count = Favorites.count();
        if (badge) {
            badge.textContent = count;
            badge.style.display = count > 0 ? 'flex' : 'none';
        }
    }

    /**
     * Update language button UI
     * @param {string} lang - Current language code
     */
    function updateLangButtonUI(lang) {
        const btn = document.getElementById('btn-language');
        if (btn) {
            btn.innerHTML = lang === 'en'
                ? '<i class="fas fa-language"></i> العربية'
                : '<i class="fas fa-language"></i> English';
        }
    }

    /**
     * Show/hide country loading skeleton
     */
    function showCountryLoading(show) {
        const loader = document.getElementById('country-loading');
        const list = document.getElementById('country-list');
        if (loader) loader.style.display = show ? 'block' : 'none';
        if (list) list.style.display = show ? 'none' : 'block';
    }

    /**
     * Show/hide station loading
     */
    function showStationLoading(show) {
        const grid = document.getElementById('stations-grid');
        const loader = document.getElementById('stations-loading');
        if (show) {
            if (grid) grid.innerHTML = '';
            if (loader) loader.style.display = 'flex';
        } else {
            if (loader) loader.style.display = 'none';
        }
    }

    /**
     * Show/hide Load More button
     * @param {boolean} show
     */
    function showLoadMoreButton(show) {
        const btn = document.getElementById('btn-load-more');
        if (btn) {
            btn.style.display = show ? 'flex' : 'none';
        }
    }

    /**
     * Set the application theme
     * @param {string} theme - 'light', 'dark', or 'neon'
     */
    function setTheme(theme) {
        currentTheme = theme;
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('radio_theme', theme);

        // Update theme button states
        document.querySelectorAll('[data-theme]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.theme === theme);
        });
    }

    /**
     * Show a toast notification
     * @param {string} message - Toast message
     * @param {string} type - 'info', 'success', 'warning', 'error'
     */
    function showToast(message, type = 'info') {
        // Remove any existing toast
        const existing = document.querySelector('.toast');
        if (existing) existing.remove();

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;

        const icons = {
            info: 'fa-info-circle',
            success: 'fa-check-circle',
            warning: 'fa-exclamation-triangle',
            error: 'fa-times-circle'
        };

        toast.innerHTML = `
            <i class="fas ${icons[type] || icons.info}"></i>
            <span>${message}</span>
        `;

        document.body.appendChild(toast);

        // Trigger animation
        requestAnimationFrame(() => {
            toast.classList.add('show');
        });

        // Auto-remove after 4 seconds
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 4000);
    }

    // Public API
    return {
        init,
        showToast,
        countryFlag
    };
})();

// Initialize the app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    App.init();
});
