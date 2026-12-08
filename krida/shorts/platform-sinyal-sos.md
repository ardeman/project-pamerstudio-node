# Adaptasi per platform — Krida Short "Sinyal SOS di Rumah Nenek"

**Skenario induk:** [short-sinyal-sos.md](short-sinyal-sos.md) (shot list, hook A/B/C, aturan edit)
**Bahasa:** Indonesia saja · **Waktu tayang:** liburan Nataru 2026 · **Ditulis:** 2026-12-08
**Platform:** YouTube Shorts · TikTok · Instagram Reels · Facebook Reels · Threads · LinkedIn

Aturan yang tetap berlaku di semua versi: caption menyebut **"tanpa internet"**, bukan "Bluetooth" (gameplay direkam lewat Wi‑Fi di simulator); hanya layar aplikasi asli; tanpa GTA, judol, taruhan uang, audio milik orang lain. Klaim yang dipakai di bawah sudah dicek ke `README.md` app Krida: main offline lewat Bluetooth atau Wi‑Fi lokal/hotspot, iOS ↔ Android, Balok 2–4 pemain, aturan game ditulis sekali di Kotlin (`shared/`), render native.

> **Catatan caption skenario induk:** baris caption di `short-sinyal-sos.md` masih berbunyi "lewat Bluetooth, tanpa internet". Pakai caption di dokumen ini; baris itu perlu diubah juga.

---

## 1. Riset: beda penonton dan algoritma per platform (2026)

Banyak angka di bawah berasal dari blog vendor (Buffer, Hootsuite, vidIQ, Later, dll.), bukan dokumen resmi platform. Yang **resmi** ditandai (R). Angka sisanya anggap arah, lalu cek ke analitik akun sendiri.

| | YouTube Shorts | TikTok | Instagram Reels | Facebook Reels | Threads | LinkedIn |
|---|---|---|---|---|---|---|
| **Siapa yang nonton (ID)** | Jangkauan ±151 jt. Semua umur, banyak nonton di TV/YouTube utama, datang dari feed Shorts. | Jangkauan ±180 jt, platform paling sering dibuka (APJII 2026: 31,8%). Paling kuat di Gen Z, tapi merata di semua umur. | Jangkauan ±108 jt. Gen Z–milenial kota; kuat untuk berbagi lewat DM. | Jangkauan ±121 jt. Paling kuat di milenial, Gen X dan boomer (APJII). Om, tante, orang tua di grup keluarga. | Jangkauan iklan ±8 jt; dibuka harian oleh ±1% (APJII 2026). Obrolan dan curhat pengalaman pribadi lebih ramai daripada berita. | Jangkauan ±37 jt; profesional, dev, founder, HR. Aktif di hari kerja, sepi saat libur Nataru. |
| **Yang bikin orang tetap nonton** | Keputusan "tonton atau geser" di layar pertama. Studio menampilkan **viewed vs swiped away** (R, sebagai metrik; bobotnya di ranking tidak dikonfirmasi). Uji ke audiens kecil dulu, lalu diperluas. | Watch time dan **completion**, lalu share. 3 detik pertama menentukan. | Kirim lewat DM (sends) dan watch time; Mosseri menyebut sends sinyal penting untuk jangkauan ke non-follower (angka "3–5× like" tidak bersumber). | Watch time dan share ke teman/grup. Meta menyebut views dan watch time Reels orisinal naik 2× (R). | Balasan (replies) dan percakapan. | Dwell time (lama berhenti di post), komentar yang panjang. |
| **Gaya hook** | Visual langsung di frame 1, tanpa intro. Judul ikut terbaca. | Pertanyaan/POV yang relate + teks besar; ucapkan kata kunci di 5 detik pertama agar auto-caption menangkap topik. | Visual yang "harus dikirim ke seseorang" ("ini kamu banget"). Cover penting untuk grid profil. | Situasi keluarga yang dikenali semua umur; teks besar, jelas tanpa suara. | Kalimat pertama teks, bukan video. Pertanyaan yang mengundang cerita. | Baris pertama teks (sebelum "…lihat selengkapnya"): klaim atau angka yang mengejutkan. |
| **Panjang ideal** | Tidak ada angka resmi. Untuk <30 s, retensi rata-rata ±65%+ dianggap bagus (vidIQ/Data Slayer, tidak resmi). Video ±11 s cocok. | Sumber tidak sepakat (15–60 s); kuncinya ditonton sampai habis. ±11 s aman. | Pendek dan selesai; tidak ada angka resmi. | Sama dengan IG; penonton FB lebih sabar terhadap cerita. | Video bukan format utama; klip pendek autoplay tanpa suara. | Video native 20–60 s atau carousel dokumen; dwell time yang dihitung. |
| **Loop vs end card** | **Loop.** Putar ulang dihitung sebagai tontonan berulang; avg % viewed >100% = ditonton ulang. | **Loop.** Tontonan ulang menaikkan watch time. | **Loop.** | **Loop**, tapi caption harus menjelaskan Krida (penonton tidak selalu klik profil). | Tidak penting; klip pendukung teks. | **End card** boleh: penonton LinkedIn tidak scroll dalam mode loop, dan butuh tahu apa produknya. |
| **Caption & hashtag** | Judul + deskripsi; maks 3 hashtag tampil di atas judul (R). Hashtag tak relevan atau tag berulang bisa dihapus (R). | Caption, teks layar dan suara dibaca untuk **pencarian TikTok**; 3–5 hashtag yang dicari orang. | **Maks 5 hashtag** per Reel sejak Des 2025 (Later, Social Media Today; satu sumber membantah, cek di app). | 2–3 hashtag; caption lebih panjang dan bercerita. | **1 topic tag** per post. | 3 hashtag di akhir. |
| **Safe zone teks (1080×1920)** | Atas 120 px, bawah 300 px, kanan 96 px terhalang. | Atas 108 px, bawah 320 px, kiri 60 px; kolom ikon di kanan. | Atas 210 px, bawah 310 px, kanan 84 px. | Mirip IG; caption FB yang dibuka menutup lebih banyak bagian bawah. | — | Feed memotong preview; teks di tengah. |
| **Jam posting (WIB)** | Sumber global tidak sepakat (siang 11–12 atau malam 18–22). Mulai dari 18–21. | Malam **19–22**, alternatif siang 11–13; hindari 02–05 dan 10–11. Rabu dan Jumat terkuat (TokPortal). | Malam **19–21**; kedua 11–13. | Sore **17–19** (titik awal, kurva global). | 11–16 (data jadwal Sendible, global). | Hari kerja pagi 07–09 atau 12–13; **jangan saat Nataru**. |
| **Yang dihukum** | Re-upload/klip orang lain tanpa perubahan berarti (rekomendasi diturunkan; penegakan per kanal) (R). Hashtag menyesatkan (R). | Video dengan watermark aplikasi lain; konten AI realistis tanpa label. Pengguna sekarang bisa mengurangi konten AI di FYP lewat slider (R). | Watermark/logo **aplikasi lain** tidak direkomendasikan; **logo sendiri boleh** (Mosseri) (R). Akun yang mayoritas tidak orisinal berhenti direkomendasikan ke non-follower (R, April 2026). | Unggahan duplikat, editan kecil, sambungan klip orang lain: jangkauan dan monetisasi turun (R, Maret 2026). | Link tidak sengaja diturunkan, tapi jarang dibalas, jadi jangkauan turun (Mosseri). | Link keluar: penalti diperdebatkan (0–60% menurut sumber berbeda). Video eksternal (link YouTube) jauh kalah dari upload native. |

**Kesimpulan untuk Krida:**
1. **Satu master loop** cukup untuk TikTok, Shorts, Reels IG dan Reels FB. Yang berbeda: hook yang diuji, cover, caption, hashtag, jam, dan cara mengukur. Ini juga lebih murah: tidak perlu render ulang Blender atau beli suara baru.
2. Selalu ekspor **file bersih dari editor**, jangan unduh dari TikTok lalu unggah ke IG/FB/YT (watermark TikTok = dihukum di Meta dan YouTube). Video kita orisinal, jadi mengunggah file yang sama di tiap platform tidak melanggar aturan "unoriginal" (aturan itu tentang konten orang lain dan unggahan ulang tanpa perubahan).
3. Threads dan LinkedIn butuh **post yang berbeda**, bukan sekadar klip yang sama.
4. Nataru menggeser jam: orang di kampung, libur, lebih lama di HP siang hari. Mulai dari jam di atas, lalu bandingkan dengan grafik aktivitas follower di analitik.

---

## 2. Master loop (dipakai TikTok, Shorts, Reels IG, Reels FB)

**Panjang:** ±11 s, bukan 10,5 s. Dialog shot 4 (1,76 s + 0,88 s) tidak muat di slot 1,3 s. Usulan: P2 "Yang kalah cuci piring!" di shot 4 (jadi ±1,9 s), lalu P1 **"Deal."** jatuh di awal shot 5 di atas PiP (J-cut), supaya gameplay tetap mulai cepat. Kalau owner memilih memanjangkan shot 4 utuh, total ±11,9 s; tetap cocok untuk semua platform di bawah. Sambungan loop shot 8 → shot 0 tidak berubah.

**Kotak aman bersama** (gabungan tiga platform, dari tabel di atas): teks penting di dalam **x 90–960, y 250–1500** pada kanvas 1080×1920. Kolom ikon kanan (TikTok/IG/YT) menutup sekitar x >960 di setengah bawah layar; caption menutup y >1600 (FB lebih tinggi saat dibuka). Cek preview di app sebelum posting; editor seperti Kapwing/Flixier punya overlay per platform.

**Shot yang overlay-nya berubah** (edit teks saja, tanpa render ulang 3D):

| Shot | Sekarang di skenario | Ubah ke |
|---|---|---|
| 0 | `Siapa yang bakal nyuci ini?` besar | Taruh di y 280–520, bukan paling atas (IG menutup 210 px atas). |
| 1 | `NGGAK!` raksasa "memenuhi lebar layar" | Lebar maks ±840 px, pusat x ±525, y 700–1000. Kolom ketik "bisa mabar tanpa sinyal?" tetap terbaca; ini juga kata kunci pencarian TikTok. |
| 2 | `POV: …` | Tambah subtitle kecil **"Siapa bilang?"** di y ±1350–1450. |
| 4 | `Yang kalah cuci piring.` | Tetap; tambah subtitle **"Deal."** saat suara P1 (di shot 5 kalau J-cut). |
| 5–8 | Logo Krida kecil di **pojok kanan bawah** | Pindah ke **kiri atas** (x 90–260, y 260–330). Pojok kanan bawah tertutup ikon dan caption di keempat platform. |
| 6 | `4 HP · 1 meja · 0 kuota` | Tambah subtitle **"Ikut dong!"**. |
| 7 | `KALAH` / `MENANG` split | Label P1 (kanan) maks x 940 dan di atas y 1400, supaya tidak tertutup ikon like/komentar. |

Subtitle dialog dipasang di master, bukan hanya di FB: penonton Reels dan FB sering tanpa suara, dan auto-caption bahasa Indonesia tidak selalu akurat. Jangan nyalakan auto-caption platform di atasnya (jadi dobel).

**Label AI:** karakter adalah animasi voxel dari Blender (tidak realistis), tapi suaranya dari ElevenLabs. Aturan label wajib di TikTok, YouTube dan Meta menyasar konten yang tampak realistis; cek pertanyaan label di layar upload masing-masing dan isi jujur. Di TikTok, label AI bisa mengurangi jangkauan ke penonton yang menurunkan slider AI; itu harga yang diterima, jangan disembunyikan.

**Audio:** unggah dengan suara asli video (music bed, SFX dan suara dari ElevenLabs yang sudah dibeli). Beri nama sound di TikTok/IG: **"NGGAK! — Sinyal SOS"**, supaya orang lain bisa memakai teriakan Om.

---

## 3. Per platform

### TikTok — tempat uji hook

**Versi:** master loop, ±11 s. **Ketiga hook** diuji di sini (penonton terbesar, frekuensi posting tinggi tidak dihukum): A dulu, B dan C menyusul 2–3 hari kemudian, seperti rencana di skenario.
**Teks layar:** sesuai master. Kata kunci pencarian ada di layar (shot 1: "bisa mabar tanpa sinyal?") dan di caption.
**Loop:** tetap.

**Caption:**
> Sinyal SOS di rumah nenek, tetap mabar 😤 Yang kalah cuci piring 🍽️
> Krida: main board game bareng HP di sebelahmu, tanpa internet.

**Hashtag (3–5):** `#mabar #gametanpainternet #rumahnenek #liburanakhirtahun #Krida`
Sebelum posting, ketik "mabar tanpa", "game tanpa internet", "game offline bareng" di kolom cari TikTok dan pakai saran yang muncul kalau lebih ramai.

**Komentar pin:** *Tag sepupu yang pasti kalah cuci piring tahun ini 👇*

**Catatan posting:**
- Unggah dari file master, bukan dari draf aplikasi lain. Akun bisnis hanya boleh memakai Commercial Music Library; audio kita milik sendiri, jadi aman.
- Link di caption tidak bisa diklik. Link di bio (kalau akun sudah memenuhi syarat) pakai UTM: `krida.ardeman.com/?utm_source=tiktok&utm_campaign=sinyal-sos`.
- Balas komentar "beneran bisa tanpa internet?" dengan video balasan pendek (rekaman layar room nearby). Itu konten baru, tidak perlu render.

**Yang diukur:** rata-rata durasi tonton dan **% ditonton sampai habis**; grafik retensi di detik 1–3 (hook A vs B vs C); share; sumber trafik **Search** (berhasil tidaknya kata kunci); kunjungan profil dan follower baru.

### YouTube Shorts

**Versi:** master loop dengan **hook A**. Kalau setelah seminggu TikTok menunjukkan hook B atau C jauh lebih kuat, unggah versi pemenang sebagai Short kedua (bukan menghapus yang pertama).
**Teks layar:** sesuai master. **Loop:** tetap; layar pertama harus langsung bergerak (keputusan tonton/geser terjadi di frame awal).

**Judul:** `Sinyal SOS di rumah nenek, tetap mabar 😤 #mabar #gameoffline`
**Deskripsi:**
> Libur tahun baru, sinyal SOS, yang kalah cuci piring. Krida: board game Nusantara yang bisa dimainkan bareng HP di dekatmu tanpa internet, Android dan iPhone bisa satu meja.
> krida.ardeman.com
> #mabar #gameoffline #Krida

Maks 3 hashtag tampil di atas judul; jangan tumpuk tag berulang di deskripsi.

**Catatan posting:**
- Link di deskripsi Shorts tidak bisa diklik di player. Pakai fitur **Related video** di Studio untuk menautkan Short lain dari kanal (mis. episode #2 Congklak saat sudah ada).
- Jam awal: 18–21 WIB.
- Pilih frame cover/thumbnail dari shot 1 (`NGGAK!`); terlihat di tab Shorts kanal dan di pencarian.

**Yang diukur:** **viewed vs swiped away** (target kasar: <30% geser); **avg % viewed** (>100% berarti ditonton ulang); subscriber dari Short ini.

### Instagram Reels

**Versi:** master loop, **hook A** di grid utama. Hook **B dan C sebagai Trial Reels** (ditampilkan ke non-follower dulu, tidak tampil di grid), kalau fitur itu tersedia di akun.
**Teks layar:** sesuai master. **Loop:** tetap.
**Cover:** frame shot 7 (`KALAH` / `MENANG`) atau shot 0 dengan teks `Siapa yang bakal nyuci ini?`. Potong cover 4:5/1:1 untuk grid; cek teks tidak terpotong.

**Caption:**
> Kirim ke sepupu yang pasti kalah cuci piring tahun ini 🍽️
> Sinyal SOS di rumah nenek? Tetap mabar. Krida: board game bareng HP di sebelahmu, tanpa internet. Link di bio.

Ajakan "kirim ke…" di baris pertama, karena DM/sends adalah sinyal jangkauan terkuat di Reels.

**Hashtag (maks 5):** `#mabar #gameoffline #rumahnenek #liburantahunbaru #Krida`

**Catatan posting:**
- Logo Krida sendiri di video aman; jangan pernah unggah file yang ada watermark TikTok/CapCut.
- Link di bio dengan UTM `utm_source=instagram`.
- Bagikan ke Story dengan stiker pertanyaan "Di keluargamu, yang kalah ngapain?" (jawaban bisa jadi ide hukuman episode berikutnya).

**Yang diukur:** **skip rate** (penonton yang lewat dalam 3 detik pertama), **sends**, saves, % jangkauan non-follower, ketukan link di bio. Bandingkan Trial Reels B/C dengan A di skip rate dan sends.

### Facebook Reels

**Versi:** master loop, **hook A** (teaser tumpukan piring paling dikenali penonton umur dewasa: om, tante, orang tua). Tidak diuji B/C di sini.
**Teks layar:** sesuai master (subtitle dialog paling penting di FB). **Loop:** tetap.

**Caption (lebih bercerita, untuk penonton yang tidak klik profil):**
> Libur tahun baru di rumah nenek, sinyal hilang. Anak-anak tetap main bareng, yang kalah cuci piring 😄
> Krida itu aplikasi board game (ludo, ular tangga, congklak, Balok dan lainnya) yang bisa dimainkan bareng HP di dekatnya tanpa internet. Android dan iPhone bisa main satu meja.
> krida.ardeman.com

**Hashtag (2–3):** `#Krida #liburanbareng #gameoffline`

**Catatan posting:**
- Unggah native di Page (atau "Bagikan ke Facebook" dari IG lewat Accounts Center, itu fitur Meta sendiri dan tetap dihitung orisinal). Jangan unggah file berwatermark aplikasi lain.
- Jam awal: 17–19 WIB; selama Nataru coba juga siang 12–14.
- Ajak bagikan ke grup keluarga: komentar pin *"Bagikan ke grup keluarga besar, siapa yang tahun ini kebagian cuci piring?"*

**Yang diukur:** penayangan 3 detik, rata-rata waktu tonton, **share**, komentar dengan tag, follower Page baru, klik link.

### Threads — post obrolan, klip sebagai pendukung

Threads bukan tempat loop 10 detik: jangkauannya dari balasan. Dua post:

**Post 1 (Nataru, dengan klip master, tanpa perubahan):**
> Di keluarga kalian, yang kalah main apa disuruh ngapain? Di rumah nenek kami: cuci piring segunung. Sinyal SOS pun tetap main, HP saling sambung tanpa internet 😄

Topic tag (1): **Liburan** (atau tag game yang paling ramai saat posting). Tanpa link di post; kalau ada yang tanya, balas dengan `krida.ardeman.com`.

**Post 2 (setelah Nataru, behind the scenes, thread 3–4 bagian, tanpa video atau dengan 2–3 still):**
1. "Short 11 detik tentang mabar tanpa sinyal ini dibuat tanpa kamera dan tanpa aktor. Begini caranya 🧵"
2. Karakter voxel dianimasikan di Blender (still animatic vs final).
3. Layar HP di video adalah rekaman aplikasi Krida asli, bukan mockup.
4. Pertanyaan penutup: "Kalian lebih suka lihat proses bikin game atau video lucunya?"

**Catatan:** jam awal 11–16 WIB. Balas setiap balasan di jam pertama.
**Yang diukur:** balasan, repost, views, kunjungan profil; mana yang lebih banyak dibalas, post 1 atau 2.

### LinkedIn — cerita membuat aplikasi offline multiplayer

Penonton LinkedIn tidak datang untuk komedi 10 detik; yang mereka simpan dan komentari adalah cara membuat sesuatu. Post dari **profil pribadi owner** (bukan Page), sebelum atau sesudah Nataru, karena LinkedIn sepi saat libur.

**Pilihan A (disarankan, tanpa render): carousel dokumen PDF 6 halaman** dari still yang sudah ada (`krida/out/shorts/anim/stills/`) + screenshot app asli:
1. Frame shot 1 `NGGAK!` + judul: "Bisa main game bareng tanpa sinyal?"
2. Masalahnya: libur di kampung, sinyal SOS, satu keluarga ingin main bareng.
3. Cara Krida: HP saling terhubung langsung lewat Bluetooth atau Wi‑Fi lokal; satu HP jadi host yang menentukan hasil, yang lain hanya mengirim langkah.
4. Aturan game ditulis sekali di Kotlin Multiplatform, jadi HP Android dan iPhone selalu sepakat; tampilan 3D tetap native di tiap platform.
5. Cara short ini dibuat: animatic Blender → karakter voxel → rekaman layar app asli di PiP.
6. Hasil + ajakan: "Coba di rumah saat kumpul keluarga." + krida.ardeman.com

**Pilihan B (perlu edit baru, tanpa render 3D baru): video "making of" 9:16, ±30 s, dengan end card.**

| Detik | Isi | Bahan |
|---|---|---|
| 0–3 | Shot 1 `NGGAK!` + teks "Video ini dibuat tanpa kamera." | master |
| 3–10 | Split layar: animatic vs final untuk shot 2 dan 4 | `anim/animatic.mp4` + master |
| 10–17 | Shot 5 PiP + teks "Layar game asli, direkam dari aplikasinya" | master |
| 17–24 | Dua HP dengan papan yang sama (sync) + teks "Aturan ditulis sekali di Kotlin, Android dan iPhone satu meja" | rekaman layar gameplay |
| 24–30 | Shot 7–8 lalu **end card** Krida + krida.ardeman.com (tanpa loop) | master |

Shot yang berubah dari master: 1, 2, 4, 5, 7, 8 dipotong ulang; shot 0, 3, 6 tidak dipakai; ditambah split animatic dan end card. Subtitle di semua bagian (LinkedIn diputar tanpa suara).

**Teks post (untuk A atau B):**
> Libur tahun baru, rumah nenek, sinyal SOS. Bisa main game bareng?
>
> Saya membuat Krida: board game Nusantara (ludo, congklak, Balok, dan lainnya) yang bisa dimainkan bareng HP di dekatnya, tanpa internet. Android dan iPhone di satu meja.
>
> Tiga keputusan teknis yang membuatnya jalan:
> 1. Aturan game ditulis sekali di Kotlin Multiplatform, dipakai Android dan iOS.
> 2. Satu HP jadi host yang menentukan hasil; HP lain hanya mengirim langkah.
> 3. Grafis dan radio (Bluetooth, Wi‑Fi) tetap native, supaya aplikasinya kecil dan cepat.
>
> Short promosinya juga dibuat tanpa kamera: karakter voxel di Blender, layar HP dari rekaman aplikasi asli.
>
> Kalian pernah membuat fitur offline-first? Apa yang paling susah?
>
> #KotlinMultiplatform #GameDev #IndieDev

**Link:** tidak di badan post (penalti link masih diperdebatkan, tapi tidak ada sumber yang bilang link menaikkan jangkauan). Taruh `krida.ardeman.com` di balasan saat ada yang bertanya, atau di komentar setelah 1 jam.

**Catatan posting:** hari kerja 07–09 WIB. Usulan: **Kamis 17 Des 2026** (sebelum libur) atau **Selasa 5 Jan 2027** (hari kerja pertama, sekalian membawa hasil Nataru: "short ini ditonton X kali selama libur").
**Yang diukur:** impresi, member yang dijangkau, komentar (panjang dan dari dev/founder), repost, kunjungan profil, klik link. Untuk carousel: berapa halaman yang dibuka.

---

## 4. Jadwal Nataru (usulan)

Semua jam WIB. Sesuaikan setelah 2–3 post pertama dengan grafik aktivitas follower.

| Tanggal | Platform | Apa |
|---|---|---|
| Kam 17 Des, 07.30 | LinkedIn | Carousel atau video making of (pilihan A/B) |
| Rab 23 Des, 19.00 | TikTok | Hook A |
| Rab 23 Des, 19.30 | IG Reels + FB Reels | Hook A (FB bisa jam 17.00–19.00 di hari yang sama) |
| Rab 23 Des, 20.00 | YouTube Shorts | Hook A |
| Kam 24 Des, 12.00 | Threads | Post 1 (pertanyaan + klip) |
| Sab 26 Des, 19.00 | TikTok + IG Trial Reel | Hook B |
| Sel 29 Des, 19.00 | TikTok + IG Trial Reel | Hook C |
| Jum 1 Jan, 13.00 | YouTube (opsional) | Hook pemenang sebagai Short kedua, kalau A kalah jauh |
| Sel 5 Jan | LinkedIn (kalau belum di 17 Des) / Threads post 2 | Behind the scenes + angka hasil |

Malam tahun baru (31 Des) dikosongkan: orang sibuk di luar layar.

---

## 5. Yang diukur bersama (semua platform)

| Pertanyaan | Metrik | Di mana |
|---|---|---|
| Hook mana yang menahan penonton? | Retensi 3 detik, skip rate, viewed vs swiped away | TikTok (A/B/C), IG Trial Reels, YT |
| Ditonton ulang (loop berhasil)? | % ditonton habis, avg % viewed >100% | TikTok, YT |
| Dikirim ke orang lain? | Share, sends, komentar dengan tag | TikTok, IG, FB |
| Orang mencari Krida? | Trafik Search TikTok, kunjungan profil | TikTok, IG |
| **Jadi install?** | Kunjungan `krida.ardeman.com` per `utm_source`; akuisisi harian Play Console dan App Store Connect (sumber/tanggal) | toko + situs |

Catat angka setiap post 48 jam dan 7 hari setelah tayang di tabel ini (salin baris per post). Hook pemenang dipakai untuk episode #2 Congklak.

---

## Sumber riset

**Penonton Indonesia**
- [detikInet — TikTok jadi pengguna paling banyak (jangkauan per platform)](https://inet.detik.com/cyberlife/d-8284797/orang-indonesia-doyan-main-medsos-tiktok-jadi-pengguna-paling-banyak)
- [Bisnis.com — APJII 2026: TikTok paling sering diakses](https://teknologi.bisnis.com/read/20260615/101/1981065/tiktok-jadi-aplikasi-paling-sering-diakses-pengguna-internet-ri-instagram-dan-facebook-menyusul)
- [GoodStats — media sosial paling sering diakses 2026](https://data.goodstats.id/statistic/tiktok-jadi-media-sosial-yang-paling-sering-diakses-publik-ri-2026-Mxwdn)
- [GoodStats — TikTok favorit Gen Z 2026](https://data.goodstats.id/statistic/tiktok-jadi-media-sosial-favorit-gen-z-2026-KkDYK)
- [DataReportal — Digital 2026: Indonesia](https://datareportal.com/reports/digital-2026-indonesia)
- [CNBC Indonesia — Threads 500 juta pengguna](https://www.cnbcindonesia.com/tech/20260617130459-37-743362/threads-mendadak-ramai-diserbu-pengguna-aktif-tembus-500-juta)
- [Kumparan — Threads dan X: konten obrolan pengalaman pribadi](https://kumparan.com/tantri-annisa-hanjani/threads-dan-x-serupa-tapi-tak-sama-26nVlqlJEfP)

**Algoritma dan aturan platform**
- [vidIQ — YouTube Shorts algorithm 2026](https://vidiq.com/blog/post/youtube-shorts-algorithm/)
- [YouTube Help — hashtag](https://support.google.com/youtube/answer/6390658) (resmi)
- [YouTube Help — related video di Shorts](https://support.google.com/youtube/answer/14075157) (resmi)
- [Search Engine Journal — YouTube mengutamakan Shorts orisinal](https://searchenginejournal.com/youtube-original-shorts-reposted-clips-reach/591774/)
- [vidIQ — reused content policy 2026](https://vidiq.com/blog/post/youtube-reused-content-policy-guide/)
- [Hootsuite — TikTok algorithm](https://blog.hootsuite.com/tiktok-algorithm/)
- [Sendible — cara kerja algoritma TikTok](https://www.sendible.com/insights/how-does-tiktok-algorithm-work)
- [TikTok Newsroom — kontrol konten AI di FYP](https://newsroom.tiktok.com/more-ways-to-spot-shape-and-understand-ai-content?lang=en) (resmi)
- [Social Media Today — Mosseri: logo sendiri di Reel aman](https://www.socialmediatoday.com/news/instagram-clarifies-including-your-own-logo-on-a-reel-is-ok/730852/)
- [PetaPixel — kebijakan Instagram untuk konten repost (April 2026)](https://petapixel.com/2026-04-30/new-instagram-policies-target-reposted-content/)
- [SocialPilot — Instagram Reels algorithm 2026](https://www.socialpilot.co/?p=563048)
- [Later — batas 5 hashtag Instagram](https://later.com/blog/instagram-hashtags/amp)
- [Social Media Today — Instagram membatasi hashtag](https://www.socialmediatoday.com/news/instagrams-implementing-new-limits-on-hashtag-use/808309/)
- [Meta — Rewarding Original Creators on Facebook (Maret 2026)](https://about.fb.com/news/2026/03/rewarding-original-creators/) (resmi)
- [Buffer — 10 hal tentang algoritma Threads](https://buffer.com/resources/threads-algorithm/)
- [Sendible — algoritma Threads dan jam posting](https://www.sendible.com/insights/threads-algorithm)
- [Engadget — Threads mulai menerima link](https://www.engadget.com/social-media/threads-is-finally-embracing-links-150012499.html)
- [Metricool — algoritma LinkedIn 2026](https://metricool.com/linkedin-algorithm/)
- [Agility PR — "link tax" LinkedIn](https://www.agilitypr.com/pr-news/social-media-influencer-marketing/the-linkedin-link-tax-why-sharing-your-blog-is-costing-you-60-percent-of-your-audience/)
- [Whitehat SEO — dwell time LinkedIn](https://whitehat-seo.co.uk/blog/increase-engagement-on-linkedin)

**Safe zone**
- [Reap — safe zone Shorts, Reels, TikTok](https://reap.video/blog/short-form-video-safe-zones)
- [AdaptlyPost — social media safe zones 2026](https://adaptlypost.com/blog/social-media-safe-zones-2026-complete-guide)
- [Kapwing — YouTube Shorts safe zone](https://www.kapwing.com/video-editor/youtube-shorts/safe-zone)

**Jam posting**
- [TokPortal — jam posting TikTok Indonesia](https://www.tokportal.com/learn/best-time-to-post-on-tiktok/indonesia)
- [Hashmeta — jam FYP TikTok Indonesia 2026](https://hashmeta.com/id/posts/best-tiktok-posting-times-fyp-indonesia)
- [Timetopost — Instagram Indonesia 2026](https://timetopost.co/best-time-to-post/instagram/indonesia/)
- [Timetopost — Facebook Indonesia 2026](https://timetopost.co/best-time-to-post/facebook/indonesia/)
- [SocialPilot — jam posting YouTube 2026](https://www.socialpilot.co/insights/best-time-to-post-on-youtube)
