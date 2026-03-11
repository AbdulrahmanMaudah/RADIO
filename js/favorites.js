/**
 * favorites.js - Favorites Management Module
 * Handles saving/removing favorite stations using localStorage
 */

const Favorites = (() => {
    const STORAGE_KEY = 'radio_favorites';

    /**
     * Get all favorite stations
     * @returns {Array} Array of station objects
     */
    function getAll() {
        try {
            const data = localStorage.getItem(STORAGE_KEY);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error('Error reading favorites:', e);
            return [];
        }
    }

    /**
     * Save favorites to localStorage
     * @param {Array} favorites - Array of station objects
     */
    function save(favorites) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites));
        } catch (e) {
            console.error('Error saving favorites:', e);
        }
    }

    /**
     * Add a station to favorites
     * @param {object} station - Station object from API
     * @returns {boolean} Success status
     */
    function add(station) {
        if (!station || !station.stationuuid) return false;

        const favorites = getAll();
        // Avoid duplicates
        if (favorites.some(f => f.stationuuid === station.stationuuid)) {
            return false;
        }

        // Store only necessary fields to save space
        favorites.push({
            stationuuid: station.stationuuid,
            name: station.name,
            url_resolved: station.url_resolved,
            favicon: station.favicon || '',
            country: station.country || '',
            countrycode: station.countrycode || '',
            tags: station.tags || '',
            bitrate: station.bitrate || 0,
            codec: station.codec || ''
        });

        save(favorites);
        return true;
    }

    /**
     * Remove a station from favorites
     * @param {string} stationUUID - Station UUID to remove
     * @returns {boolean} Success status
     */
    function remove(stationUUID) {
        const favorites = getAll();
        const filtered = favorites.filter(f => f.stationuuid !== stationUUID);

        if (filtered.length === favorites.length) return false;

        save(filtered);
        return true;
    }

    /**
     * Toggle a station's favorite status
     * @param {object} station - Station object
     * @returns {boolean} New favorite status (true = added, false = removed)
     */
    function toggle(station) {
        if (isFavorite(station.stationuuid)) {
            remove(station.stationuuid);
            return false;
        } else {
            add(station);
            return true;
        }
    }

    /**
     * Check if a station is in favorites
     * @param {string} stationUUID - Station UUID to check
     * @returns {boolean}
     */
    function isFavorite(stationUUID) {
        return getAll().some(f => f.stationuuid === stationUUID);
    }

    /**
     * Get the count of favorites
     * @returns {number}
     */
    function count() {
        return getAll().length;
    }

    /**
     * Clear all favorites
     */
    function clear() {
        save([]);
    }

    // Public API
    return {
        getAll,
        add,
        remove,
        toggle,
        isFavorite,
        count,
        clear
    };
})();
