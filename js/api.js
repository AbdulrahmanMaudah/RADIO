/**
 * api.js - Radio Browser API Integration
 * Handles all communication with the Radio Browser API
 * API Docs: https://api.radio-browser.info
 */

const RadioAPI = (() => {
    // Base API URL - using a reliable server
    const BASE_URL = 'https://de1.api.radio-browser.info/json';

    /**
     * Generic fetch wrapper with error handling
     * @param {string} endpoint - API endpoint path
     * @param {object} params - Query parameters
     * @returns {Promise<Array>} API response data
     */
    async function fetchAPI(endpoint, params = {}) {
        const url = new URL(`${BASE_URL}${endpoint}`);
        Object.keys(params).forEach(key => {
            if (params[key] !== undefined && params[key] !== null && params[key] !== '') {
                url.searchParams.append(key, params[key]);
            }
        });

        try {
            const response = await fetch(url.toString(), {
                headers: { 'User-Agent': 'RadioApp/1.0' }
            });
            if (!response.ok) {
                throw new Error(`API Error: ${response.status} ${response.statusText}`);
            }
            return await response.json();
        } catch (error) {
            console.error(`Failed to fetch ${endpoint}:`, error);
            throw error;
        }
    }

    /**
     * Get list of all countries with station counts
     * @returns {Promise<Array>} List of country objects
     */
    async function getCountries() {
        const data = await fetchAPI('/countries', {
            order: 'stationcount',
            reverse: 'true',
            hidebroken: 'true'
        });
        // Filter out countries with no stations
        return data.filter(c => c.stationcount > 0);
    }

    /**
     * Get stations by country code
     * @param {string} countryCode - ISO 3166-1 alpha-2 country code
     * @param {number} limit - Max number of stations
     * @param {number} offset - Pagination offset
     * @returns {Promise<Array>} List of station objects
     */
    async function getStationsByCountry(countryCode, limit = 50, offset = 0) {
        let stations = await fetchAPI('/stations/bycountrycodeexact/' + countryCode, {
            limit,
            offset,
            order: 'clickcount',
            reverse: 'true',
            hidebroken: 'true'
        });

        // Inject missing Yemen stations if viewing Yemen
        if (countryCode.toUpperCase() === 'YE' && offset === 0) {
            const yemenStations = [
                {
                    stationuuid: "custom-almaqrami",
                    name: "Al-Maqrami (المقرمي)",
                    url_resolved: "https://stream.zeno.fm/f0u9zsc8y1duv",
                    favicon: "https://zenolive.com.s3.amazonaws.com/f0u9zsc8y1duv/9266736a-202a-4428-bdbd-1282c611488c.jpg",
                    tags: "yemen,arabic,islamic",
                    countrycode: "YE",
                    country: "Yemen",
                    bitrate: 128
                },
                {
                    stationuuid: "custom-yemen-fm",
                    name: "Yemen FM (يمن إف إم)",
                    url_resolved: "http://stream.zenolive.com/54v14c278tzuv",
                    favicon: "https://zenolive.com.s3.amazonaws.com/54v14c278tzuv/c2bc0ec6-758a-4933-a309-848cfbe254ee.jpg",
                    tags: "yemen,arabic,news,music",
                    countrycode: "YE",
                    country: "Yemen",
                    bitrate: 128
                },
                {
                    stationuuid: "custom-delta-fm",
                    name: "Delta FM (دلتا اف ام)",
                    url_resolved: "http://cp12.serverse.com:7057/stream",
                    favicon: "",
                    tags: "yemen,sanaa,music",
                    countrycode: "YE",
                    country: "Yemen",
                    bitrate: 128
                },
                {
                    stationuuid: "custom-sanaa-radio",
                    name: "Sana'a Radio (إذاعة صنعاء)",
                    url_resolved: "https://stream.zeno.fm/sc56v2a5p0quv",
                    favicon: "",
                    tags: "sanaa,news,culture",
                    countrycode: "YE",
                    country: "Yemen",
                    bitrate: 128
                },
                {
                    stationuuid: "custom-taiz-radio",
                    name: "Taiz Radio (إذاعة تعز)",
                    url_resolved: "http://stream.zeno.fm/5r4wpx07p0quv",
                    favicon: "",
                    tags: "taiz,local,arabic",
                    countrycode: "YE",
                    country: "Yemen",
                    bitrate: 128
                }
            ];
            
            // Check if they are already in the list to prevent duplicates
            const existingUuids = new Set(stations.map(s => s.stationuuid));
            const stationsToAdd = yemenStations.filter(s => !existingUuids.has(s.stationuuid));
            
            stations = [...stationsToAdd, ...stations];
        }

        return stations;
    }

    /**
     * Search stations by name
     * @param {string} name - Search query
     * @param {number} limit - Max results
     * @returns {Promise<Array>} Matching stations
     */
    async function searchStations(name, limit = 50) {
        return await fetchAPI('/stations/byname/' + encodeURIComponent(name), {
            limit,
            order: 'clickcount',
            reverse: 'true',
            hidebroken: 'true'
        });
    }

    /**
     * Search stations by tag/genre
     * @param {string} tag - Genre/tag to search
     * @param {number} limit - Max results
     * @returns {Promise<Array>} Matching stations
     */
    async function getStationsByTag(tag, limit = 50) {
        return await fetchAPI('/stations/bytag/' + encodeURIComponent(tag), {
            limit,
            order: 'clickcount',
            reverse: 'true',
            hidebroken: 'true'
        });
    }

    /**
     * Get top/popular stations
     * @param {number} limit - Max results
     * @returns {Promise<Array>} Top stations
     */
    async function getTopStations(limit = 50) {
        return await fetchAPI('/stations/topclick/' + limit, {
            hidebroken: 'true'
        });
    }

    /**
     * Get popular tags/genres
     * @param {number} limit - Max results
     * @returns {Promise<Array>} Popular tags
     */
    async function getTopTags(limit = 30) {
        return await fetchAPI('/tags', {
            order: 'stationcount',
            reverse: 'true',
            limit,
            hidebroken: 'true'
        });
    }

    /**
     * Register a station click (helps improve API stats)
     * @param {string} stationUUID - Station UUID
     */
    async function clickStation(stationUUID) {
        try {
            await fetchAPI('/url/' + stationUUID);
        } catch (e) {
            // Non-critical, ignore errors
        }
    }

    // Public API
    return {
        getCountries,
        getStationsByCountry,
        searchStations,
        getStationsByTag,
        getTopStations,
        getTopTags,
        clickStation
    };
})();
