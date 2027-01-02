export type SupportedLanguage = 'English (US)' | 'Bahasa Indonesia';

export interface Translations {
  localeCode: 'en' | 'id';
  nav: {
    home: string;
    downloads: string;
    bookmarks: string;
    history: string;
    extensions: string;
    newTab: string;
    settings: string;
    help: string;
  };
  toolbar: {
    share: string;
    splitView: string;
    newWindow: string;
    searchPlaceholder: string;
    copyUrl: string;
    openInNewTab: string;
    bookmarkPage: string;
    removeBookmark: string;
    notSignedIn: string;
    signInProviders: string;
    signOut: string;
    profileAndSettings: string;
    bookmarksBarEmpty: string;
    quickNotes: string;
    quickNotesPlaceholder: string;
  };
  shield: {
    title: string;
    subtitleOn: string;
    subtitleOff: string;
    blockedOnTab: string;
    masterLabel: string;
    adsLabel: string;
    youtubeLabel: string;
    cookiesLabel: string;
    openSettings: string;
    statusActive: string;
    statusPaused: string;
  };
  newTab: {
    welcomeBack: string;
    searchPlaceholder: string;
    searchButton: string;
    addShortcut: string;
    remove: string;
  };
  settings: {
    title: string;
    searchPlaceholder: string;
    noMatches: string;
    tabs: {
      profile: string;
      general: string;
      appearance: string;
      search: string;
      privacy: string;
      downloads: string;
      system: string;
      about: string;
    };
    profile: {
      signIn: string;
      signOut: string;
      editProfile: string;
      cancel: string;
      save: string;
      displayName: string;
      emailLabel: string;
      notSignedIn: string;
      passwordsTitle: string;
      passwordsDesc: string;
    };
    general: {
      startupTitle: string;
      startupDesc: string;
      startupNewTab: string;
      startupRestore: string;
      defaultBrowserTitle: string;
      defaultBrowserDescDesktop: string;
      defaultBrowserDescWeb: string;
      defaultBrowserBadgeDesktop: string;
      defaultBrowserBadgeWeb: string;
      languageTitle: string;
      languageDesc: string;
      spellingTitle: string;
      spellingDesc: string;
      keyboardHintTitle: string;
      keyboardHintDesc: string;
    };
    appearance: {
      themeModeTitle: string;
      themeModeDesc: string;
      dark: string;
      light: string;
      system: string;
      surfaceTitle: string;
      surfaceDesc: string;
      accentTitle: string;
      accentDesc: string;
      fontFamilyTitle: string;
      fontFamilyDesc: string;
      fontSizeTitle: string;
      fontSizeDesc: string;
      pageZoomTitle: string;
      pageZoomDesc: string;
      showHomeTitle: string;
      showHomeDesc: string;
      showBookmarksBarTitle: string;
      showBookmarksBarDesc: string;
      showToolbarExtTitle: string;
      showToolbarExtDesc: string;
      showToolbarDlTitle: string;
      showToolbarDlDesc: string;
      showFullUrlTitle: string;
      showFullUrlDesc: string;
      sidebarPosTitle: string;
      sidebarPosDesc: string;
      left: string;
      right: string;
      compactTitle: string;
      compactDesc: string;
      tabCloseTitle: string;
      tabCloseDesc: string;
      tabCloseActive: string;
      tabCloseHover: string;
      tabCloseAlways: string;
      framedTitle: string;
      framedDesc: string;
      resetThemeTitle: string;
      resetThemeDesc: string;
      resetToDefault: string;
    };
    search: {
      engineTitle: string;
      engineDesc: string;
      suggestionsTitle: string;
      suggestionsDesc: string;
      shortcutsTitle: string;
      shortcutsDesc: string;
    };
    shieldCard: {
      heading: string;
      subheading: string;
      masterTitle: string;
      masterDesc: string;
      adsTitle: string;
      adsDesc: string;
      youtubeTitle: string;
      youtubeDesc: string;
      cookiesTitle: string;
      cookiesDesc: string;
      blockedTotal: string;
    };
    privacy: {
      thirdPartyTitle: string;
      thirdPartyDesc: string;
      httpsTitle: string;
      httpsDesc: string;
      dntTitle: string;
      dntDesc: string;
      clearOnExitTitle: string;
      clearOnExitDesc: string;
      clearDataTitle: string;
      clearDataDesc: string;
      clearDataBtn: string;
    };
    downloads: {
      locationTitle: string;
      askTitle: string;
      askDesc: string;
      notifyTitle: string;
      notifyDesc: string;
    };
    system: {
      memoryTitle: string;
      memoryDesc: string;
      energyTitle: string;
      energyDesc: string;
      hwTitle: string;
      hwDesc: string;
      bgTitle: string;
      bgDesc: string;
      resetAllTitle: string;
      resetAllDesc: string;
      resetAllBtn: string;
    };
  };
  pages: {
    historyTitle: string;
    searchHistory: string;
    clearBrowsingData: string;
    noHistory: string;
    downloadsTitle: string;
    searchDownloads: string;
    clearAll: string;
    noDownloads: string;
    bookmarksTitle: string;
    searchBookmarks: string;
    addBookmark: string;
    importExport: string;
    noBookmarks: string;
    extensionsTitle: string;
    searchExtensions: string;
    loadUnpacked: string;
    developerMode: string;
    noExtensions: string;
  };
  toast: {
    languageChanged: string;
    shieldOn: string;
    shieldOff: string;
  };
}

const EN: Translations = {
  localeCode: 'en',
  nav: {
    home: 'Home',
    downloads: 'Downloads',
    bookmarks: 'Bookmarks',
    history: 'History',
    extensions: 'Extensions',
    newTab: 'New Tab',
    settings: 'Settings',
    help: 'Help',
  },
  toolbar: {
    share: 'Share',
    splitView: 'Split View',
    newWindow: 'New Window',
    searchPlaceholder: 'Search Fogser or type a URL',
    copyUrl: 'Copy current URL',
    openInNewTab: 'Open in new tab',
    bookmarkPage: 'Bookmark this page',
    removeBookmark: 'Remove bookmark',
    notSignedIn: 'Not signed in',
    signInProviders: 'Sign in (Google, GitHub, Email)',
    signOut: 'Sign out',
    profileAndSettings: 'Profile & Settings',
    bookmarksBarEmpty: 'Bookmarks Bar is empty · Click to add bookmarks',
    quickNotes: 'Quick Notes',
    quickNotesPlaceholder: 'Jot down links or notes...',
  },
  shield: {
    title: 'Fogser Shield',
    subtitleOn: 'Active protection enabled',
    subtitleOff: 'Shield paused for browsing',
    blockedOnTab: 'Blocked on this tab',
    masterLabel: 'Shield Protection',
    adsLabel: 'Ads & Trackers',
    youtubeLabel: 'YouTube Ad-Skipper',
    cookiesLabel: 'Cookie Pop-ups',
    openSettings: 'Shield & Privacy Settings',
    statusActive: 'ON',
    statusPaused: 'OFF',
  },
  newTab: {
    welcomeBack: 'Welcome back',
    searchPlaceholder: 'Search with Fogser or enter URL...',
    searchButton: 'Search',
    addShortcut: 'Add Shortcut',
    remove: 'Remove',
  },
  settings: {
    title: 'Settings',
    searchPlaceholder: 'Search settings',
    noMatches: 'No settings match',
    tabs: {
      profile: 'Profile',
      general: 'General',
      appearance: 'Appearance',
      search: 'Search Engine',
      privacy: 'Privacy & Security',
      downloads: 'Downloads',
      system: 'System & Performance',
      about: 'About Fogser',
    },
    profile: {
      signIn: 'Sign in',
      signOut: 'Sign out',
      editProfile: 'Edit Profile',
      cancel: 'Cancel',
      save: 'Save',
      displayName: 'Display name',
      emailLabel: 'Email label',
      notSignedIn: 'Not signed in',
      passwordsTitle: 'Passwords & Autofill',
      passwordsDesc: 'Offer to save passwords when signing in to supported pages.',
    },
    general: {
      startupTitle: 'On startup',
      startupDesc: 'Choose what Fogser shows when you open it.',
      startupNewTab: 'Open the New Tab page',
      startupRestore: 'Continue where you left off',
      defaultBrowserTitle: 'Default browser',
      defaultBrowserDescDesktop: 'Running natively inside the frameless tao + wry desktop host.',
      defaultBrowserDescWeb: 'Fogser is running as a web browser shell in this window.',
      defaultBrowserBadgeDesktop: 'Desktop (tao + wry)',
      defaultBrowserBadgeWeb: 'Web preview mode',
      languageTitle: 'Language',
      languageDesc: 'Preferred display language for menus, toolbar, and internal pages.',
      spellingTitle: 'Check spelling while typing',
      spellingDesc: 'Highlight spelling mistakes inside text fields.',
      keyboardHintTitle: 'Keyboard shortcut hint',
      keyboardHintDesc: 'Show subtle shortcut keys at the bottom-left of New Tab.',
    },
    appearance: {
      themeModeTitle: 'Theme mode',
      themeModeDesc: 'Choose Dark, Light, or follow your operating system preference.',
      dark: 'Dark',
      light: 'Light',
      system: 'System',
      surfaceTitle: 'Surface theme',
      surfaceDesc: 'Subtle background palette matched to your current mode.',
      accentTitle: 'Accent color',
      accentDesc: 'Highlight color for toggles, focus borders, and active tabs.',
      fontFamilyTitle: 'Font family',
      fontFamilyDesc: 'Typography used across the Fogser browser interface.',
      fontSizeTitle: 'Font size',
      fontSizeDesc: 'Adjust interface text scale.',
      pageZoomTitle: 'Page zoom',
      pageZoomDesc: 'Default zoom level applied to newly opened tabs.',
      showHomeTitle: 'Show Home button',
      showHomeDesc: 'Display the Home icon beside Reload in the toolbar.',
      showBookmarksBarTitle: 'Show bookmarks bar',
      showBookmarksBarDesc: 'Display a compact bar under the address bar for Bookmarks Bar items.',
      showToolbarExtTitle: 'Show Extensions shortcut in toolbar',
      showToolbarExtDesc: 'Keep the puzzle icon visible next to Downloads.',
      showToolbarDlTitle: 'Show Downloads shortcut in toolbar',
      showToolbarDlDesc: 'Keep the Downloads arrow visible next to your profile avatar.',
      showFullUrlTitle: 'Always show full URLs',
      showFullUrlDesc: 'Display full https:// protocol and path in the address bar.',
      sidebarPosTitle: 'Sidebar position',
      sidebarPosDesc: 'Place vertical tabs on the left or right side of the window.',
      left: 'Left',
      right: 'Right',
      compactTitle: 'Compact mode',
      compactDesc: 'Reduce toolbar and tab height for more vertical viewport space.',
      tabCloseTitle: 'Tab close buttons',
      tabCloseDesc: 'Choose when the close button (×) appears on sidebar tabs.',
      tabCloseActive: 'Active tab only',
      tabCloseHover: 'On hover',
      tabCloseAlways: 'Always show',
      framedTitle: 'Framed window mode',
      framedDesc: 'Show desktop margin and rounded edges around the browser.',
      resetThemeTitle: 'Reset theme to default',
      resetThemeDesc: 'Restore default Dark Carbon theme, accent, fonts, and toolbar.',
      resetToDefault: 'Reset to default',
    },
    search: {
      engineTitle: 'Default search engine',
      engineDesc: 'Used when entering search queries in the address bar.',
      suggestionsTitle: 'Show search suggestions',
      suggestionsDesc: 'Suggest matching internal pages and bookmarks while typing.',
      shortcutsTitle: 'Address bar search shortcuts',
      shortcutsDesc: 'Allow fogser:// shortcuts like fogser://history and fogser://settings.',
    },
    shieldCard: {
      heading: 'Fogser Shield & Privacy',
      subheading: 'Built-in ad blocker, tracker blocker, YouTube ad-skipper, and cookie banner cleaner.',
      masterTitle: 'Enable Fogser Shield (Master Switch)',
      masterDesc: 'Turn all built-in ad, tracker, YouTube ad, and cookie pop-up protections on or off.',
      adsTitle: 'Block Ads & Trackers',
      adsDesc: 'Blocks known ad networks, analytics endpoints, and cosmetic banner slots.',
      youtubeTitle: 'Auto-Skip & Mute YouTube Ads',
      youtubeDesc: 'Automatically mutes, speeds up, and clicks Skip on YouTube video ads.',
      cookiesTitle: 'Hide Cookie Consent Pop-ups',
      cookiesDesc: 'Dismisses intrusive cookie consent banners and restores page scrolling.',
      blockedTotal: 'Blocked this session',
    },
    privacy: {
      thirdPartyTitle: 'Block third-party cookies',
      thirdPartyDesc: 'Apply stricter isolation for embedded web frames.',
      httpsTitle: 'HTTPS-Only Mode',
      httpsDesc: 'Always upgrade typed domain names to secure https:// URLs.',
      dntTitle: 'Send "Do Not Track"',
      dntDesc: 'Send a privacy preference header where supported.',
      clearOnExitTitle: 'Clear browsing data on exit',
      clearOnExitDesc: 'Automatically clear history when closing the window.',
      clearDataTitle: 'Clear browsing data',
      clearDataDesc: 'Delete saved history, downloads, and temporary state.',
      clearDataBtn: 'Clear browsing data',
    },
    downloads: {
      locationTitle: 'Download location',
      askTitle: 'Ask where to save each file',
      askDesc: 'Prompt before downloading files locally.',
      notifyTitle: 'Show downloads when finished',
      notifyDesc: 'Display a brief toast notification when a download finishes.',
    },
    system: {
      memoryTitle: 'Memory Saver',
      memoryDesc: 'Reduce footprint of inactive background tabs.',
      energyTitle: 'Energy Saver',
      energyDesc: 'Limit subtle visual transitions when idle.',
      hwTitle: 'Hardware acceleration',
      hwDesc: 'Use GPU compositing when available.',
      bgTitle: 'Continue running background apps',
      bgDesc: 'Keep browser helpers responsive after closing windows.',
      resetAllTitle: 'Reset Fogser to defaults',
      resetAllDesc: 'Clear local tabs, settings, history, and shortcuts.',
      resetAllBtn: 'Reset everything',
    },
  },
  pages: {
    historyTitle: 'History',
    searchHistory: 'Search history',
    clearBrowsingData: 'Clear browsing data',
    noHistory: 'No browsing history yet',
    downloadsTitle: 'Downloads',
    searchDownloads: 'Search downloads',
    clearAll: 'Clear all',
    noDownloads: 'No downloads yet',
    bookmarksTitle: 'Bookmarks',
    searchBookmarks: 'Search bookmarks',
    addBookmark: 'Add Bookmark',
    importExport: 'Import / Export',
    noBookmarks: 'No bookmarks saved yet',
    extensionsTitle: 'Extensions',
    searchExtensions: 'Search extensions',
    loadUnpacked: 'Load unpacked',
    developerMode: 'Developer mode',
    noExtensions: 'No extensions installed',
  },
  toast: {
    languageChanged: 'Language switched to English (US)',
    shieldOn: 'Fogser Shield enabled',
    shieldOff: 'Fogser Shield paused',
  },
};

const ID: Translations = {
  localeCode: 'id',
  nav: {
    home: 'Beranda',
    downloads: 'Unduhan',
    bookmarks: 'Bookmark',
    history: 'Riwayat',
    extensions: 'Ekstensi',
    newTab: 'Tab Baru',
    settings: 'Pengaturan',
    help: 'Bantuan',
  },
  toolbar: {
    share: 'Bagikan',
    splitView: 'Layar Terpisah',
    newWindow: 'Jendela Baru',
    searchPlaceholder: 'Cari di Fogser atau ketik URL',
    copyUrl: 'Salin URL saat ini',
    openInNewTab: 'Buka di tab baru',
    bookmarkPage: 'Simpan ke bookmark',
    removeBookmark: 'Hapus bookmark',
    notSignedIn: 'Belum masuk',
    signInProviders: 'Masuk (Google, GitHub, Email)',
    signOut: 'Keluar',
    profileAndSettings: 'Profil & Pengaturan',
    bookmarksBarEmpty: 'Bilah Bookmark kosong · Klik untuk menambah',
    quickNotes: 'Catatan Cepat',
    quickNotesPlaceholder: 'Tulis tautan atau catatan...',
  },
  shield: {
    title: 'Fogser Shield',
    subtitleOn: 'Perlindungan aktif berjalan',
    subtitleOff: 'Perisai dijeda sementara',
    blockedOnTab: 'Diblokir di tab ini',
    masterLabel: 'Perlindungan Perisai',
    adsLabel: 'Iklan & Pelacak',
    youtubeLabel: 'Lewati Iklan YouTube',
    cookiesLabel: 'Pop-up Cookie',
    openSettings: 'Pengaturan Shield & Privasi',
    statusActive: 'AKTIF',
    statusPaused: 'MATI',
  },
  newTab: {
    welcomeBack: 'Selamat datang kembali',
    searchPlaceholder: 'Cari dengan Fogser atau masukkan URL...',
    searchButton: 'Cari',
    addShortcut: 'Tambah Pintasan',
    remove: 'Hapus',
  },
  settings: {
    title: 'Pengaturan',
    searchPlaceholder: 'Cari pengaturan',
    noMatches: 'Tidak ada pengaturan yang cocok dengan',
    tabs: {
      profile: 'Profil',
      general: 'Umum',
      appearance: 'Tampilan',
      search: 'Mesin Pencari',
      privacy: 'Privasi & Keamanan',
      downloads: 'Unduhan',
      system: 'Sistem & Performa',
      about: 'Tentang Fogser',
    },
    profile: {
      signIn: 'Masuk',
      signOut: 'Keluar',
      editProfile: 'Ubah Profil',
      cancel: 'Batal',
      save: 'Simpan',
      displayName: 'Nama tampilan',
      emailLabel: 'Label email',
      notSignedIn: 'Belum masuk',
      passwordsTitle: 'Kata Sandi & Isi Otomatis',
      passwordsDesc: 'Tawarkan penyimpanan kata sandi secara lokal saat masuk ke halaman.',
    },
    general: {
      startupTitle: 'Saat mulai',
      startupDesc: 'Pilih halaman yang dibuka saat Fogser dijalankan.',
      startupNewTab: 'Buka halaman Tab Baru',
      startupRestore: 'Lanjutkan sesi terakhir',
      defaultBrowserTitle: 'Browser default',
      defaultBrowserDescDesktop: 'Berjalan native di dalam host desktop tao + wry tanpa bingkai.',
      defaultBrowserDescWeb: 'Fogser sedang berjalan sebagai pratinjau web di jendela ini.',
      defaultBrowserBadgeDesktop: 'Desktop (tao + wry)',
      defaultBrowserBadgeWeb: 'Mode pratinjau web',
      languageTitle: 'Bahasa',
      languageDesc: 'Bahasa tampilan utama untuk menu, toolbar, dan halaman internal.',
      spellingTitle: 'Periksa ejaan saat mengetik',
      spellingDesc: 'Tandai kesalahan ejaan di dalam kolom input teks.',
      keyboardHintTitle: 'Petunjuk pintasan keyboard',
      keyboardHintDesc: 'Tampilkan tombol pintasan di pojok kiri bawah Tab Baru.',
    },
    appearance: {
      themeModeTitle: 'Mode tema',
      themeModeDesc: 'Pilih Gelap, Terang, atau ikuti preferensi sistem operasi.',
      dark: 'Gelap',
      light: 'Terang',
      system: 'Sistem',
      surfaceTitle: 'Warna permukaan',
      surfaceDesc: 'Palet latar yang disesuaikan dengan mode tema Anda saat ini.',
      accentTitle: 'Warna aksen',
      accentDesc: 'Warna sorotan untuk toggle, fokus input, dan tab aktif.',
      fontFamilyTitle: 'Jenis huruf',
      fontFamilyDesc: 'Tipografi yang dipakai di seluruh antarmuka Fogser.',
      fontSizeTitle: 'Ukuran huruf',
      fontSizeDesc: 'Sesuaikan skala teks antarmuka.',
      pageZoomTitle: 'Zoom halaman',
      pageZoomDesc: 'Tingkat zoom awal untuk tab yang baru dibuka.',
      showHomeTitle: 'Tampilkan tombol Beranda',
      showHomeDesc: 'Munculkan ikon Beranda di samping tombol Muat Ulang.',
      showBookmarksBarTitle: 'Tampilkan bilah bookmark',
      showBookmarksBarDesc: 'Tampilkan bilah ringkas di bawah address bar untuk Bookmark Bar.',
      showToolbarExtTitle: 'Tampilkan pintasan Ekstensi di toolbar',
      showToolbarExtDesc: 'Tampilkan ikon puzzle di samping tombol Unduhan.',
      showToolbarDlTitle: 'Tampilkan pintasan Unduhan di toolbar',
      showToolbarDlDesc: 'Tampilkan panah Unduhan di samping avatar profil.',
      showFullUrlTitle: 'Selalu tampilkan URL lengkap',
      showFullUrlDesc: 'Tampilkan protokol https:// dan path lengkap di address bar.',
      sidebarPosTitle: 'Posisi sidebar',
      sidebarPosDesc: 'Letakkan tab vertikal di sisi kiri atau kanan jendela.',
      left: 'Kiri',
      right: 'Kanan',
      compactTitle: 'Mode ringkas',
      compactDesc: 'Kurangi tinggi toolbar dan tab untuk ruang baca lebih luas.',
      tabCloseTitle: 'Tombol tutup tab',
      tabCloseDesc: 'Pilih kapan tombol tutup (×) muncul pada tab di sidebar.',
      tabCloseActive: 'Hanya tab aktif',
      tabCloseHover: 'Saat diarahkan kursor',
      tabCloseAlways: 'Selalu tampil',
      framedTitle: 'Mode jendela berbingkai',
      framedDesc: 'Tampilkan margin desktop dan sudut membulat di sekeliling browser.',
      resetThemeTitle: 'Kembalikan tema default',
      resetThemeDesc: 'Pulihkan tema Dark Carbon, aksen, huruf, dan toolbar bawaan.',
      resetToDefault: 'Reset ke default',
    },
    search: {
      engineTitle: 'Mesin pencari default',
      engineDesc: 'Digunakan saat Anda melakukan pencarian lewat address bar.',
      suggestionsTitle: 'Tampilkan saran pencarian',
      suggestionsDesc: 'Sarankan halaman internal dan bookmark yang cocok saat mengetik.',
      shortcutsTitle: 'Pintasan address bar',
      shortcutsDesc: 'Izinkan perintah fogser:// seperti fogser://history dan fogser://settings.',
    },
    shieldCard: {
      heading: 'Fogser Shield & Privasi',
      subheading: 'Pemblokir iklan, pelacak, skip iklan YouTube otomatis, dan pembersih pop-up cookie bawaan.',
      masterTitle: 'Aktifkan Fogser Shield (Master Switch)',
      masterDesc: 'Hidupkan atau matikan seluruh perlindungan iklan, pelacak, YouTube, dan cookie.',
      adsTitle: 'Blokir Iklan & Pelacak Web (Ads & Trackers)',
      adsDesc: 'Memblokir jaringan iklan populer, endpoint analitik, dan elemen banner.',
      youtubeTitle: 'Lewati & Bisukan Iklan YouTube Otomatis',
      youtubeDesc: 'Membisukan, mempercepat, dan langsung mengklik Lewati pada iklan video YouTube.',
      cookiesTitle: 'Sembunyikan Banner Cookie Pop-up',
      cookiesDesc: 'Menutup otomatis banner izin cookie yang mengganggu dan memulihkan scroll halaman.',
      blockedTotal: 'Diblokir sesi ini',
    },
    privacy: {
      thirdPartyTitle: 'Blokir cookie pihak ketiga',
      thirdPartyDesc: 'Terapkan isolasi lebih ketat pada bingkai web yang disematkan.',
      httpsTitle: 'Mode HTTPS Saja',
      httpsDesc: 'Otomatis tingkatkan domain yang diketik menjadi https://.',
      dntTitle: 'Kirim "Jangan Lacak" (Do Not Track)',
      dntDesc: 'Sertakan preferensi privasi agar situs tidak melacak aktivitas Anda.',
      clearOnExitTitle: 'Hapus data penjelajahan saat keluar',
      clearOnExitDesc: 'Otomatis bersihkan riwayat ketika jendela ditutup.',
      clearDataTitle: 'Hapus data penjelajahan',
      clearDataDesc: 'Hapus riwayat, unduhan, dan data sementara tersimpan.',
      clearDataBtn: 'Hapus data penjelajahan',
    },
    downloads: {
      locationTitle: 'Lokasi unduhan',
      askTitle: 'Tanya lokasi simpan setiap file',
      askDesc: 'Tampilkan konfirmasi sebelum menyimpan file secara lokal.',
      notifyTitle: 'Tampilkan notifikasi saat selesai',
      notifyDesc: 'Munculkan pesan singkat ketika file selesai diunduh.',
    },
    system: {
      memoryTitle: 'Penghemat Memori',
      memoryDesc: 'Kurangi penggunaan memori untuk tab yang tidak aktif.',
      energyTitle: 'Penghemat Energi',
      energyDesc: 'Batasi animasi halus saat aplikasi sedang diam.',
      hwTitle: 'Akselerasi perangkat keras',
      hwDesc: 'Gunakan compositing GPU jika tersedia.',
      bgTitle: 'Tetap jalankan aplikasi latar belakang',
      bgDesc: 'Biarkan helper browser tetap responsif setelah jendela ditutup.',
      resetAllTitle: 'Reset seluruh data Fogser',
      resetAllDesc: 'Hapus tab lokal, pengaturan, riwayat, dan pintasan.',
      resetAllBtn: 'Reset semuanya',
    },
  },
  pages: {
    historyTitle: 'Riwayat',
    searchHistory: 'Cari riwayat',
    clearBrowsingData: 'Hapus data penjelajahan',
    noHistory: 'Belum ada riwayat penjelajahan',
    downloadsTitle: 'Unduhan',
    searchDownloads: 'Cari unduhan',
    clearAll: 'Hapus semua',
    noDownloads: 'Belum ada unduhan',
    bookmarksTitle: 'Bookmark',
    searchBookmarks: 'Cari bookmark',
    addBookmark: 'Tambah Bookmark',
    importExport: 'Impor / Ekspor',
    noBookmarks: 'Belum ada bookmark tersimpan',
    extensionsTitle: 'Ekstensi',
    searchExtensions: 'Cari ekstensi',
    loadUnpacked: 'Muat ekstensi',
    developerMode: 'Mode pengembang',
    noExtensions: 'Belum ada ekstensi terpasang',
  },
  toast: {
    languageChanged: 'Bahasa diubah ke Bahasa Indonesia',
    shieldOn: 'Fogser Shield diaktifkan',
    shieldOff: 'Fogser Shield dijeda',
  },
};

export function getTranslations(language: string): Translations {
  return language === 'Bahasa Indonesia' ? ID : EN;
}
