# Save my Rupiah 📉

Game Flappy Bird versi chart kurs USD/IDR. Yang terbang bukan burung, tapi
garis chart kurs dolar ke rupiah — mulai dari **1 USD = Rp18.390,60**.

Terbang ke atas = rupiah menguat (kurs turun, garis jadi **hijau**).
Jatuh ke bawah = dolar menguat (kurs naik, garis jadi **merah**).
Lewati celah di antara kolom dolar, kumpulkan saldo penyelamatan, dan
jangan sampai rupiahnya jebol!

## Cara main

- **Ketuk / klik / Spasi / panah atas** buat terbang naik
- Lewati satu kolom dolar: **+Rp5.000** saldo penyelamatan
- Garis turun (tren melemah) selama 1 detik: **-Rp1.000**
- HUD menampilkan kurs live dan delta-nya dari kurs awal
- Nabrak kolom atau jatuh ke dasar = **Rupiah jebol!**
- Pangkatmu naik dari Magang BI sampai Gubernur BI sesuai skor

## Menjalankan

Game ini HTML/CSS/JavaScript murni, tanpa build step dan tanpa server.
Skor terbaik dan pengaturan suara disimpan lokal di browser (`localStorage`).

```bash
# opsi 1: buka langsung
open index.html

# opsi 2: server lokal sederhana
python3 -m http.server 8000
# lalu buka http://localhost:8000
```

Bisa juga langsung di-deploy ke GitHub Pages dari branch `main`.

## Struktur project

| File | Isi |
| --- | --- |
| `index.html` | Struktur halaman, menu, HUD, dan overlay |
| `style.css` | Tema putih, menu pixel ala Flappy Bird, kartu dan tombol |
| `game.js` | Fisika, pipa dolar, garis chart hijau/merah, saldo, suara |

## Teknologi

- Canvas 2D untuk gameplay
- WebAudio untuk efek suara (tanpa file audio)
- Font [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P)
  (SIL Open Font License 1.1) dan Space Grotesk dari Google Fonts

## Catatan

Kurs di game ini fiktif untuk keperluan permainan — bukan data real-time
dan bukan nasihat keuangan. Game ini tidak berafiliasi dengan Bank Indonesia.
