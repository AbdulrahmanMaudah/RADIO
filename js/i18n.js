/**
 * i18n.js - Internationalization Module
 * Supports Arabic and English with RTL/LTR switching
 */

const I18n = (() => {
    // Current language (Default: 'ar')
    let currentLang = localStorage.getItem('radio_lang') || 'ar';

    // Translation dictionaries
    const translations = {
        en: {
            appTitle: 'Global Radio',
            appSubtitle: 'Listen to the world',
            searchPlaceholder: 'Search stations, countries, genres...',
            countries: 'Countries',
            favorites: 'Favorites',
            genres: 'Genres',
            allCountries: 'All Countries',
            topStations: 'Top Stations',
            noStations: 'No stations found',
            noFavorites: 'No favorite stations yet',
            loading: 'Loading...',
            loadingStations: 'Loading stations...',
            loadingCountries: 'Loading countries...',
            play: 'Play',
            stop: 'Stop',
            record: 'Record',
            stopRecording: 'Stop Recording',
            recording: 'Recording',
            volume: 'Volume',
            nowPlaying: 'Now Playing',
            stationInfo: 'Station Info',
            country: 'Country',
            genre: 'Genre',
            bitrate: 'Bitrate',
            addFavorite: 'Add to Favorites',
            removeFavorite: 'Remove from Favorites',
            theme: 'Theme',
            lightTheme: 'Light',
            darkTheme: 'Dark',
            neonTheme: 'Neon',
            oceanTheme: 'Ocean',
            forestTheme: 'Forest',
            sunsetTheme: 'Sunset',
            draculaTheme: 'Dracula',
            hackerTheme: 'Hacker',
            cyberTheme: 'Cyberpunk',
            roseTheme: 'Rose Gold',
            lavenderTheme: 'Lavender',
            coffeeTheme: 'Coffee',
            midnightTheme: 'Midnight',
            language: 'Language',
            arabic: 'العربية',
            english: 'English',
            filterCountries: 'Filter countries...',
            clickToPlay: 'Click to play',
            errorLoading: 'Error loading data. Please try again.',
            errorPlaying: 'Error playing station. Try another one.',
            recordingSaved: 'Recording saved!',
            selectStation: 'Select a station to start listening',
            kbps: 'kbps',
            stations: 'stations',
            popularGenres: 'Popular Genres',
            footerEn: 'Made with ❤️ by Eng. Abdulrahman Maudah',
            footerAr: 'صنع بحب ❤️ م/ عبدالرحمن معوضه',
            searchCountries: 'Search countries...',
            moreStations: 'Load More Stations',
            connectionError: 'Connection error. Check your internet.',
            retryBtn: 'Retry',
            recTime: 'Rec Time',
            developerInfo: 'Developer Info',
            developerName: 'Eng. Abdulrahman Maudah',
            developerRole: 'Developer & Designer | AI Specialist',
            developerBio: 'Passionate software engineer and designer specializing in modern web and desktop applications, artificial intelligence, and crafting beautiful user experiences.',
            footerMadeWith: 'Made with',
            footerBy: 'by',
            allRightsReserved: 'All Rights Reserved',
            appFooterText: 'Global Radio © 2026 All Rights Reserved | Made with ❤️ | Abdulrahman Maudah',
        },
        ar: {
            appTitle: 'راديو العالم',
            appSubtitle: 'استمع إلى العالم',
            searchPlaceholder: 'ابحث عن محطات، دول، أنواع...',
            countries: 'الدول',
            favorites: 'المفضلة',
            genres: 'الأنواع',
            allCountries: 'جميع الدول',
            topStations: 'أفضل المحطات',
            noStations: 'لا توجد محطات',
            noFavorites: 'لا توجد محطات مفضلة بعد',
            loading: 'جاري التحميل...',
            loadingStations: 'جاري تحميل المحطات...',
            loadingCountries: 'جاري تحميل الدول...',
            play: 'تشغيل',
            stop: 'إيقاف',
            record: 'تسجيل',
            stopRecording: 'إيقاف التسجيل',
            recording: 'جاري التسجيل',
            volume: 'الصوت',
            nowPlaying: 'يعمل الآن',
            stationInfo: 'معلومات المحطة',
            country: 'الدولة',
            genre: 'النوع',
            bitrate: 'معدل البت',
            addFavorite: 'إضافة للمفضلة',
            removeFavorite: 'إزالة من المفضلة',
            theme: 'المظهر',
            lightTheme: 'فاتح',
            darkTheme: 'داكن',
            neonTheme: 'نيون',
            oceanTheme: 'محيط',
            forestTheme: 'غابة',
            sunsetTheme: 'غروب',
            draculaTheme: 'دراكولا',
            hackerTheme: 'هاكر',
            cyberTheme: 'سايبر بانك',
            roseTheme: 'ذهب وردي',
            lavenderTheme: 'لافندر',
            coffeeTheme: 'قهوة',
            midnightTheme: 'منتصف الليل',
            language: 'اللغة',
            arabic: 'العربية',
            english: 'English',
            filterCountries: 'تصفية الدول...',
            clickToPlay: 'انقر للتشغيل',
            errorLoading: 'خطأ في تحميل البيانات. حاول مرة أخرى.',
            errorPlaying: 'خطأ في تشغيل المحطة. جرب محطة أخرى.',
            recordingSaved: 'تم حفظ التسجيل!',
            selectStation: 'اختر محطة للاستماع',
            kbps: 'ك.ب/ث',
            stations: 'محطة',
            popularGenres: 'الأنواع الشائعة',
            footerEn: 'Made with ❤️ by Eng. Abdulrahman Maudah',
            footerAr: 'صنع بحب ❤️ م/ عبدالرحمن معوضه',
            searchCountries: 'ابحث عن دول...',
            moreStations: 'تحميل المزيد من المحطات',
            connectionError: 'خطأ في الاتصال. تحقق من الإنترنت.',
            retryBtn: 'إعادة المحاولة',
            recTime: 'مدة التسجيل',
            developerInfo: 'معلومات المطور',
            developerName: 'م/ عبدالرحمن معوضه',
            developerRole: 'مطور ومصمم | متخصص في الذكاء الاصطناعي',
            developerBio: 'مهندس برمجيات ومصمم شغوف متخصص في تطبيقات الويب وسطح المكتب الحديثة والذكاء الاصطناعي وصياغة تجارب مستخدم متميزة.',
            footerMadeWith: 'صنع بحب',
            footerBy: 'بواسطة',
            allRightsReserved: 'جميع الحقوق محفوظة',
            appFooterText: 'راديو العالم © 2026 جميع الحقوق محفوظة | صنع بحب ❤️ | عبدالرحمن معوضه',
        }
    };

    /**
     * Get translation for a key
     * @param {string} key - Translation key
     * @returns {string} Translated text
     */
    function t(key) {
        return translations[currentLang][key] || translations['en'][key] || key;
    }

    /**
     * Set the active language and update the UI direction
     * @param {string} lang - Language code ('en' or 'ar')
     */
    function setLanguage(lang) {
        currentLang = lang;
        localStorage.setItem('radio_lang', lang);

        // Update document direction
        document.documentElement.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
        document.documentElement.setAttribute('lang', lang);

        // Update all elements with data-i18n attribute
        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.getAttribute('data-i18n');
            if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
                el.placeholder = t(key);
            } else {
                el.textContent = t(key);
            }
        });

        // Update font family for Arabic
        if (lang === 'ar') {
            document.body.style.fontFamily = "'Tajawal', 'Inter', sans-serif";
        } else {
            document.body.style.fontFamily = "'Inter', 'Tajawal', sans-serif";
        }
    }

    /**
     * Get current language code
     * @returns {string} Current language code
     */
    function getLang() {
        return currentLang;
    }

    /**
     * Toggle between Arabic and English
     * @returns {string} New language code
     */
    function toggleLanguage() {
        const newLang = currentLang === 'en' ? 'ar' : 'en';
        setLanguage(newLang);
        return newLang;
    }

    // Public API
    return { t, setLanguage, getLang, toggleLanguage };
})();
