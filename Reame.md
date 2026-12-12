campus-3d-web/
├── index.html                  # Halaman utama & elemen UI (loading, info gedung)
├── package.json                # Daftar library (three, vite, dll)
├── vite.config.js              # Konfigurasi build tool
│
├── public/                     # Aset statis yang langsung dimuat browser
│   └── models/
│       ├── kampus.glb          # Model 3D bangunan & lingkungan kampus
│       ├── player.glb          # Model karakter utama + animasi
│       └── npc.glb             # Model karakter NPC + animasi
│
└── src/                        # Kode sumber utama (modular)
    ├── main.js                 # Titik masuk utama (inisialisasi game loop)
    ├── styles/
    │   └── main.css            # Styling untuk UI overlay, HUD, dan loading screen
    │
    ├── core/                   # Pengaturan dasar dunia 3D
    │   ├── SceneManager.js     # Setup Scene, Camera, Renderer, & Lighting (matahari/langit)
    │   ├── AssetLoader.js      # Memuat file .glb dan mengatur progress loading bar
    │   └── PhysicsCollision.js # Deteksi tabrakan agar karakter tidak tembus tembok
    │
    ├── entities/               # Objek hidup di dalam game
    │   ├── Player.js           # Kontrol gerak, kamera, dan animasi karakter utama
    │   └── NPCManager.js       # Mengatur spawn, jalur (waypoints), dan animasi banyak NPC
    │
    ├── world/                  # Logika spesifik lingkungan kampus
    │   ├── CampusMap.js        # Memuat gedung kampus & mengatur bayangan (shadow)
    │   └── Waypoints.js        # Daftar koordinat (x, y, z) jalur jalan kaki NPC
    │
    └── ui/                     # Pengatur tampilan antarmuka
        └── UIManager.js        # Menampilkan/menyembunyikan pop-up info gedung



// Untuk Jalanin Game Dengan 2 ip Windows And Hp
npm run dev -- --host