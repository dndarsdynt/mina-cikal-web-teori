(function (globalWindow) {
  'use strict';

  const MinaCikal = (globalWindow.MinaCikal = globalWindow.MinaCikal || {});

  function createDefaultDeliveryFees() {
    return {
      'Kabupaten Kuningan': 50000,
      'Kabupaten Cirebon': 75000
    };
  }

  function createDefaultBankAccounts() {
    return [
      {
        id: 'bank-1',
        bankName: 'BCA',
        bankAccountNumber: '1234 5678 9012',
        bankAccountHolder: 'Suhadi'
      },
      {
        id: 'bank-2',
        bankName: 'BRI',
        bankAccountNumber: '0099 0100 1234 567',
        bankAccountHolder: 'Suhadi'
      }
    ];
  }

  function createDefaultBanners() {
    return {
      hero: {
        imageUrl: 'assets/images/hero-budidaya.jpg',
        badgeText: 'Bibit lele • Kuningan—Cirebon',
        title: 'Pilih bibit lele untuk kebutuhan kolam Anda.',
        subtitle:
          'Lihat pilihan Mutiara dan Masamo, ukuran yang tersedia, serta informasi stok dalam satu katalog.',
        buttonText: 'Lihat Bibit',
        buttonLink: 'pages/katalog.html',
        overlayOpacity: 0.55
      },
      promo: {
        active: false,
        badge: 'INFO PENGANTARAN',
        text: 'Pilihan pengantaran langsung wilayah Kabupaten Kuningan dan Kabupaten Cirebon tersedia setiap hari!',
        linkText: 'Pelajari',
        linkUrl: '#area-layanan'
      },
      consultation: {
        kicker: 'Butuh Bantuan?',
        title: 'Konsultasikan kebutuhan kolam atau ukuran bibit dengan pengelola Mina Cikal.',
        subtitle:
          'Tanyakan ketersediaan stok bak, kesiapan kolam terpal atau tanah, hingga jadwal pengantaran langsung melalui chat WhatsApp.',
        buttonText: 'Chat WhatsApp Admin'
      }
    };
  }

  function createDefaultShippingZones() {
    return [
      { id: 'z-1', minDistanceKm: 0, maxDistanceKm: 10, fee: 50000, active: true },
      { id: 'z-2', minDistanceKm: 10, maxDistanceKm: 20, fee: 75000, active: true },
      { id: 'z-3', minDistanceKm: 20, maxDistanceKm: 35, fee: 100000, active: true }
    ];
  }

  function createDefaultSettings() {
    return {
      name: 'Mina Cikal',
      ownerName: 'Suhadi',
      address:
        'Desa Nanggela, Dusun Pahing, Blok, Jl. Cireja Belakang SDN 2, RT.014/RW.003, Nanggela, Kec. Cidahu, Kabupaten Kuningan, Jawa Barat 45595',
      latitude: -6.9812,
      longitude: 108.641,
      whatsappNumber: '6281234567890',
      operatingHours: 'Senin - Minggu: 08:00 - 17:00 WIB',
      lowStockThreshold: 1000,
      supportedRegencies: ['Kabupaten Kuningan', 'Kabupaten Cirebon'],
      regencyDeliveryFees: createDefaultDeliveryFees(),
      bankName: 'BCA',
      bankAccountNumber: '1234 5678 9012',
      bankAccountHolder: 'Suhadi',
      bankAccounts: createDefaultBankAccounts(),
      banners: createDefaultBanners()
    };
  }

  function createEmptySettings() {
    return {
      name: 'Mina Cikal',
      ownerName: 'Suhadi',
      address: '',
      latitude: null,
      longitude: null,
      whatsappNumber: '',
      operatingHours: '',
      lowStockThreshold: 1000,
      supportedRegencies: ['Kabupaten Kuningan', 'Kabupaten Cirebon'],
      regencyDeliveryFees: createDefaultDeliveryFees(),
      bankName: 'BCA',
      bankAccountNumber: '1234 5678 9012',
      bankAccountHolder: 'Suhadi',
      bankAccounts: createDefaultBankAccounts(),
      banners: createDefaultBanners()
    };
  }

  function createSeed() {
    return {
      schemaVersion: 1,
      settings: createDefaultSettings(),
      shippingZones: createDefaultShippingZones(),
      products: JSON.parse(JSON.stringify(BAK_CATALOG)),
      catalogSyncVersion: 3,
      settingsSyncVersion: 4,
      customers: [],
      cart: [],
      orders: [],
      reviews: [],
      session: null,
      geocodeCache: {}
    };
  }

  const BAK_CATALOG = [
    {
      id: 'p-mutiara-bak1',
      type: 'mutiara',
      bakNumber: 1,
      sizeMinCm: 1,
      sizeMaxCm: 2,
      pricePerFish: 150,
      stockCount: 15000,
      photo: 'assets/images/products/bak-1.jpg',
      description:
        'Bibit lele Mutiara ukuran 1-2 cm di Bak 1. Lincah, sehat, seragam, dan adaptif terhadap air kolam terpal maupun tanah.',
      advantages: [
        'Pertumbuhan cepat dan seragam',
        'Daya tahan tubuh tinggi terhadap fluktuasi cuaca',
        'Nafsu makan sangat aktif sejak awal tebar'
      ],
      certificateNumber: '',
      active: true
    },
    {
      id: 'p-mutiara-bak2',
      type: 'mutiara',
      bakNumber: 2,
      sizeMinCm: 2,
      sizeMaxCm: 3,
      pricePerFish: 200,
      stockCount: 12000,
      photo: 'assets/images/products/bak-2.jpg',
      description:
        'Bibit lele Mutiara ukuran 2-3 cm di Bak 2. Siap tebar di kolam pendederan maupun kolam pembesaran.',
      advantages: [
        'Keseragaman ukuran terjamin',
        'Mudah beradaptasi dengan pakan pelet mikro',
        'Tingkat kelangsungan hidup (SR) tinggi'
      ],
      certificateNumber: '',
      active: true
    },
    {
      id: 'p-mutiara-bak3',
      type: 'mutiara',
      bakNumber: 3,
      sizeMinCm: 3,
      sizeMaxCm: 4,
      pricePerFish: 250,
      stockCount: 8000,
      photo: 'assets/images/products/bak-3.jpg',
      description:
        'Bibit lele Mutiara ukuran 3-4 cm di Bak 3. Telah lolos sortir ketat dengan stamina fisik prima dan gerakan lincah.',
      advantages: [
        'Efisiensi konversi pakan (FCR) hemat dan optimal',
        'Tahan terhadap fluktuasi suhu air kolam',
        'Laju pertumbuhan harian terbukti cepat'
      ],
      certificateNumber: '',
      active: true
    },
    {
      id: 'p-masamo-bak4',
      type: 'masamo',
      bakNumber: 4,
      sizeMinCm: 4,
      sizeMaxCm: 5,
      pricePerFish: 300,
      stockCount: 10000,
      photo: 'assets/images/products/bak-4.jpg',
      description:
        'Bibit lele Masamo bersertifikat resmi di Bak 4. Ciri khas kepala lonjong, sungut panjang, dan bentuk tubuh padat berotot.',
      advantages: [
        'Laju pertumbuhan pesat dan agresif terhadap pakan',
        'Toleran terhadap tingkat kepadatan tebar tinggi',
        'Tersertifikasi resmi BBPBL Sukamandi'
      ],
      certificateNumber: 'SK-BBPBL-MSM-2024-08',
      active: true
    },
    {
      id: 'p-masamo-bak5',
      type: 'masamo',
      bakNumber: 5,
      sizeMinCm: 5,
      sizeMaxCm: 6,
      pricePerFish: 350,
      stockCount: 6000,
      photo: 'assets/images/products/bak-5.jpg',
      description:
        'Bibit lele Masamo bersertifikat resmi di Bak 5. Ukuran ideal untuk akselerasi panen pada kolam terpal bioflok maupun kolam tanah.',
      advantages: [
        'Tingkat kanibalisme sangat rendah saat ukuran seragam',
        'Nafsu makan tinggi dengan pakan pelet standar',
        'Pertumbuhan daging tebal dan padat merata'
      ],
      certificateNumber: 'SK-BBPBL-MSM-2024-08',
      active: true
    },
    {
      id: 'p-mutiara-bak6',
      type: 'mutiara',
      bakNumber: 6,
      sizeMinCm: 6,
      sizeMaxCm: 7,
      pricePerFish: 400,
      stockCount: 4500,
      photo: 'assets/images/products/bak-6.jpg',
      description:
        'Bibit lele Mutiara ukuran 6-7 cm di Bak 6. Bibit remaja yang tangguh dan siap dipacu hingga ukuran konsumsi dalam waktu singkat.',
      advantages: [
        'Waktu pembesaran hingga panen sangat singkat (40-50 hari)',
        'Daya tahan fisik sangat kuat terhadap perubahan cuaca ekstrem',
        'Keseragaman ukuran sortir akurat'
      ],
      certificateNumber: '',
      active: true
    },
    {
      id: 'p-masamo-bak7',
      type: 'masamo',
      bakNumber: 7,
      sizeMinCm: 7,
      sizeMaxCm: 8,
      pricePerFish: 500,
      stockCount: 3500,
      photo: 'assets/images/products/bak-7.jpg',
      description:
        'Bibit lele Masamo bersertifikat resmi di Bak 7. Kondisi tubuh tebal, sangat aktif bergerak, dan responsif terhadap pakan apung.',
      advantages: [
        'Toleransi tinggi terhadap kadar amoniak dan fluktuasi air kolam',
        'Sangat cocok untuk tebar padat sistem resirkulasi/bioflok',
        'Sertifikasi resmi galur murni Masamo'
      ],
      certificateNumber: 'SK-BBPBL-MSM-2024-09',
      active: true
    },
    {
      id: 'p-mutiara-bak8',
      type: 'mutiara',
      bakNumber: 8,
      sizeMinCm: 8,
      sizeMaxCm: 9,
      pricePerFish: 600,
      stockCount: 5000,
      photo: 'assets/images/products/bak-8.jpg',
      description:
        'Bibit lele Mutiara ukuran 8-9 cm di Bak 8. Ukuran semi-konsumsi (sangkal) dengan ketahanan tubuh maksimal dan minim risiko kematian.',
      advantages: [
        'Tingkat mortalitas mendekati 0% saat adaptasi di kolam baru',
        'Pertambahan bobot harian sangat signifikan',
        'Dapat langsung memakan pakan apung butiran medium-besar'
      ],
      certificateNumber: '',
      active: true
    },
    {
      id: 'p-masamo-bak9',
      type: 'masamo',
      bakNumber: 9,
      sizeMinCm: 9,
      sizeMaxCm: 10,
      pricePerFish: 750,
      stockCount: 4000,
      photo: 'assets/images/products/bak-9.jpg',
      description:
        'Bibit lele Masamo bersertifikat resmi ukuran 9-10 cm di Bak 9. Kualitas super untuk pembudidaya yang menginginkan target panen kilat 3-4 minggu.',
      advantages: [
        'Siap panen konsumsi dalam tempo 25-30 hari',
        'Struktur daging padat dan tidak mudah susut saat panen',
        'Sertifikasi resmi keaslian galur bibit Masamo'
      ],
      certificateNumber: 'SK-BBPBL-MSM-2024-10',
      active: true
    },
    {
      id: 'p-mutiara-bak10',
      type: 'mutiara',
      bakNumber: 10,
      sizeMinCm: 10,
      sizeMaxCm: 12,
      pricePerFish: 950,
      stockCount: 3000,
      photo: 'assets/images/products/bak-10.jpg',
      description:
        'Lele Mutiara grade calon indukan muda / sangkal besar ukuran 10-12 cm di Bak 10. Cocok untuk stok bibit premium atau calon indukan pemijahan berkualitas.',
      advantages: [
        'Dapat difungsikan sebagai calon indukan seleksi trah unggul',
        'Struktur fisik proporsional dan sehat tanpa cacat',
        'Sangat tangguh dan tahan terhadap berbagai kondisi air kolam'
      ],
      certificateNumber: '',
      active: true
    }
  ];

  function createDemoPreset() {
    return {
      schemaVersion: 1,
      settings: createDefaultSettings(),
      shippingZones: createDefaultShippingZones(),
      products: JSON.parse(JSON.stringify(BAK_CATALOG)),
      catalogSyncVersion: 3,
      settingsSyncVersion: 4,
      customers: [
        {
          id: 'c-demo-1',
          name: 'Budi Santoso',
          email: 'budi@mail.com',
          phone: '081234567891',
          demoAuthProvider: 'local',
          createdAt: '2026-11-01T08:00:00.000Z'
        }
      ],
      cart: [],
      orders: [
        {
          id: 'MC-DEMO01',
          customerId: 'c-demo-1',
          items: [
            {
              productId: 'p-mutiara-bak2',
              type: 'mutiara',
              bakNumber: 2,
              sizeMinCm: 2,
              sizeMaxCm: 3,
              pricePerFish: 200,
              quantity: 1000,
              subtotal: 200000
            }
          ],
          subtotal: 200000,
          deliveryMethod: 'delivery',
          shippingFee: 50000,
          total: 250000,
          deliveryAddress: {
            detail: 'Jl. Siliwangi No. 12, Kuningan',
            regency: 'Kabupaten Kuningan'
          },
          regency: 'Kabupaten Kuningan',
          requestedDate: '2026-11-10',
          requestedTime: '09:00',
          paymentStatus: 'paid',
          orderStatus: 'completed',
          createdAt: '2026-11-09T08:00:00.000Z',
          paidAt: '2026-11-09T08:30:00.000Z',
          completedAt: '2026-11-10T11:00:00.000Z',
          paymentDeadline: '2026-11-10T08:00:00.000Z',
          statusHistory: [
            { status: 'awaiting_confirmation', at: '2026-11-09T08:00:00.000Z' },
            { status: 'paid', at: '2026-11-09T08:30:00.000Z' },
            { status: 'confirmed', at: '2026-11-09T09:00:00.000Z' },
            { status: 'preparing', at: '2026-11-10T07:30:00.000Z' },
            { status: 'on_the_way', at: '2026-11-10T08:30:00.000Z' },
            { status: 'arrived', at: '2026-11-10T09:30:00.000Z' },
            { status: 'completed', at: '2026-11-10T11:00:00.000Z' }
          ],
          stockRestored: false
        }
      ],
      reviews: [
        {
          id: 'rev-demo-1',
          orderId: 'MC-DEMO01',
          customerId: 'c-demo-1',
          customerName: 'Budi Santoso',
          rating: 5,
          comment:
            'Bibit Mutiara lincah dan seragam, pengantaran tepat waktu ke Kuningan. Sangat puas!',
          createdAt: '2026-11-10T14:00:00.000Z'
        }
      ],
      session: null,
      geocodeCache: {}
    };
  }

  MinaCikal.createSeed = createSeed;
  MinaCikal.createDefaultSettings = createDefaultSettings;
  MinaCikal.createEmptySettings = createEmptySettings;
  MinaCikal.createDefaultShippingZones = createDefaultShippingZones;
  MinaCikal.createDefaultBankAccounts = createDefaultBankAccounts;
  MinaCikal.BAK_CATALOG = BAK_CATALOG;
  MinaCikal.createDemoPreset = createDemoPreset;
})(typeof window !== 'undefined' ? window : global);
