# Skenario master — Bilah Aksara Short: “Butuh penguji beta”

**Judul kerja:** Bantu uji Bilah Aksara (Android + iOS)
**Tujuan:** naikkan **closed tester Play** (aktif 14 hari) dan **TestFlight**
**Format master:** vertikal 9:16 · **±15 detik** · loop (kecuali LinkedIn)
**Bahasa:** Indonesia (landing punya EN; short kampanye tester = ID dulu)
**Ditulis:** 2026-12-08
**Storyboard panel:** [storyboard-beta-tester.html](storyboard-beta-tester.html)  
**Adaptasi per platform:** [platform-beta-tester.md](platform-beta-tester.md)  
**Riset viral (sumber):** [riset-viral-sosmed.md](riset-viral-sosmed.md)  
**Cara sampai terinstall di HP:** [cara-install-beta.md](cara-install-beta.md)

**Produk (klaim aman):** aksi petualangan dunia terbuka pixel art, Android & iOS; Era 1 gratis, cerita penuh lewat IAP; beta lewat TestFlight + Play closed testing (Google Group → Play Store). Landing opsional: https://bilahaksara.ardeman.com/

**Dilarang (lihat `docs/sensitivity-review.md` di repo game):**
- Konfirmasi parallel sejarah nyata (Aceh, nama tokoh, tanggal, tempat, bendera asli)
- “Based on true events” / hashtag sejarah perang nyata
- Watermark CapCut/TikTok saat re-upload ke Meta/YouTube
- Janji “rilis minggu ini” kalau belum; pakai **beta / uji coba**

---

## Logline

Pixel laut bergolak → deck duel → teks “game pixel Indo · lagi cari yang mau tes”. Satu janji di layar: pasang, main sesekali 14 hari, jangan dihapus. CTA di bio/komen: Android grup→Play Store, iPhone TestFlight. Loop ke gelombang pertama.

## Bahan / output

| Sumber | Isi |
|---|---|
| Clip sumber | `project-bilahaksara-godot/.tmp/campaign/segv/` (teaser vertikal) |
| Render | `node bilahaksara/shorts/render-beta-tester.mjs` |
| Master | `bilahaksara/out/shorts/beta-tester/final.mp4` (~15 s, 1080×1920) |
| Audio | dari `segv/audio.m4a` (bed teaser game, dipotong per shot) |
| Stills QA | `bilahaksara/out/shorts/beta-tester/stills/beat-*.jpg` |

Tanpa ElevenLabs/fal. Caption per platform: [platform-beta-tester.md](platform-beta-tester.md).

---

## Master shot list (±15 s, hook A)

Safe zone bersama (TikTok/IG/YT/FB): teks penting di **x 90–960, y 250–1500** pada 1080×1920. Logo pojok **kiri atas**, bukan kanan bawah.

| Detik | Visual | Teks layar | Audio |
|---|---|---|---|
| 0–2 | Gelombang + kapal pixel (sea battle) | `POV: game pixel Indo lagi cari yang mau tes` | SFX ombak / bed game |
| 2–5 | Steer + tembak / boarding | `Open-world · Android & iPhone` | Hit SFX |
| 5–8 | Deck fight 2–3 pukulan | `Era 1 gratis · cerita penuh di dalam` | Serang / parry |
| 8–11 | Title Bilah Aksara + tagline | `Cukup main sesekali · 14 hari` | Soft sting |
| 11–14 | Split tombol mental: Android / iPhone | `Pasang · main sesekali · jangan dihapus` | — |
| 14–15 | Gelombang = frame 0 (loop) | `Link di bio / komen yang dipin` | Loop cut |

**Hook B (uji di TikTok 2–3 hari kemudian):** buka dengan teks besar `Google butuh 12 orang yang aktif main.` lalu baru gameplay.
**Hook C:** buka dengan bug→fix (“dulu roll tembus tembok → udah beres”) lalu ajakan ikut tes.

## End card / CTA teks (master)

> Bilah Aksara — pixel open-world indie.
> Mau bantu tes? Android: join grup → Play Store. iPhone: TestFlight.
> Link di bio / komen yang dipin.

Jangan taruh deep link panjang di overlay; detail di [cara-install-beta.md](cara-install-beta.md).

## Label AI

Gameplay = capture asli. Kalau pakai VO ElevenLabs / musik generate, isi label AI jujur di TikTok/Meta/YouTube saat ditanya.
