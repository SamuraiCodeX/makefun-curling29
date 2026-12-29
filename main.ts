// Penyerahan "Button & Broom — Harbor Ice Curling" ke grader make.fun.
//
// Alur program ini sengaja lurus dan bisa diulang persis:
//   1. periksa folder screenshots/ (jumlah, format, ukuran tiap berkas),
//   2. pastikan game/index.html ada,
//   3. salin game/ dan screenshot terpilih ke direktori keluaran,
//   4. bangun dossier.json lewat buildDossier dari vendor kit,
//   5. cetak satu baris ringkasan.
// Direktori keluaran diambil dari MAKEFUN_OUTPUT_DIR; bila variabel itu
// tidak diset, dipakai /output seperti di lingkungan penilaian.
// Hanya pustaka standar Node yang dipakai, tanpa jaringan dan tanpa acak,
// jadi pohon masukan yang sama selalu menghasilkan byte keluaran yang sama.

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

/** Batas ukuran satu screenshot: 256 KiB. */
const SCREENSHOT_BYTE_CEILING = 262144;

/** Jumlah screenshot yang diterima grader, inklusif di kedua ujung. */
const FEWEST_SHOTS = 3;
const MOST_SHOTS = 4;

/** Ekstensi gambar yang boleh masuk folder screenshots/. */
const ALLOWED_SHOT_EXTENSION = /\.(?:jpe?g|png)$/i;

/**
 * Susun batas-batas dossier sesuai aturan kit. Dipisah jadi fungsi sendiri
 * supaya angka-angkanya terbaca sebagai satu paket aturan, bukan tersebar
 * di tengah alur penyalinan.
 */
function dossierLimits(): DossierCaps {
  return {
    text_max_bytes: 163840,
    screenshots: { max: MOST_SHOTS, max_bytes: SCREENSHOT_BYTE_CEILING },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };
}

/**
 * Ambil daftar nama berkas screenshot yang terlihat (bukan berkas tersembunyi
 * berawalan titik), terurut menaik supaya urutan penyalinan selalu tetap.
 * Folder yang hilang langsung menghentikan program sebelum apa pun disalin.
 */
function collectShotNames(shotsFolder: string): string[] {
  if (!fs.existsSync(shotsFolder)) {
    throw new Error('screenshots/ is missing');
  }
  const visible = fs
    .readdirSync(shotsFolder)
    .filter((entryName) => !entryName.startsWith('.'));
  visible.sort();
  return visible;
}

/**
 * Audit daftar screenshot: jumlahnya harus 3-4, tiap berkas harus JPEG/PNG,
 * dan tidak ada yang melewati batas byte. Semua pemeriksaan selesai di sini
 * sebelum satu byte pun ditulis ke keluaran.
 */
function auditShots(shotsFolder: string, shotNames: string[]): void {
  if (shotNames.length < FEWEST_SHOTS || shotNames.length > MOST_SHOTS) {
    throw new Error(
      `screenshots/ must hold 3 or 4 images, found ${shotNames.length}: ${shotNames.join(', ')}`,
    );
  }
  for (const shotName of shotNames) {
    if (!ALLOWED_SHOT_EXTENSION.test(shotName)) {
      throw new Error(`screenshots/${shotName} is not a JPEG or PNG`);
    }
    const shotBytes = fs.statSync(path.join(shotsFolder, shotName)).size;
    if (shotBytes > SCREENSHOT_BYTE_CEILING) {
      throw new Error(
        `screenshots/${shotName} is ${shotBytes} bytes (max ${SCREENSHOT_BYTE_CEILING})`,
      );
    }
  }
}

/**
 * Salin pohon game dan screenshot terpilih ke direktori tujuan, lalu tulis
 * dossier.json di akar tujuan. Folder tujuan dibuat rekursif lebih dulu;
 * subfolder screenshots/ dibuat eksplisit sebelum berkasnya disalin satu
 * per satu mengikuti urutan nama yang sudah terurut.
 */
function stageSubmission(
  repoRoot: string,
  destinationRoot: string,
  shotsFolder: string,
  shotNames: string[],
): void {
  fs.mkdirSync(destinationRoot, { recursive: true });
  fs.cpSync(path.join(repoRoot, 'game'), path.join(destinationRoot, 'game'), {
    recursive: true,
  });

  const stagedShotsFolder = path.join(destinationRoot, 'screenshots');
  fs.mkdirSync(stagedShotsFolder, { recursive: true });
  for (const shotName of shotNames) {
    fs.cpSync(path.join(shotsFolder, shotName), path.join(stagedShotsFolder, shotName));
  }

  const dossierText = buildDossier(destinationRoot, dossierLimits());
  fs.writeFileSync(path.join(destinationRoot, 'dossier.json'), dossierText);
}

/**
 * Titik masuk: tentukan akar repo dari lokasi berkas ini dan akar keluaran
 * dari lingkungan, jalankan audit, cek pintu masuk game, baru menyalin.
 * Pemeriksaan game/index.html sengaja sesudah audit screenshot dan sebelum
 * penyalinan, sama seperti urutan kegagalan yang diharapkan grader.
 */
function run(): void {
  const repoRoot = fileURLToPath(new URL('.', import.meta.url));
  const destinationRoot = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  const shotsFolder = path.join(repoRoot, 'screenshots');

  const shotNames = collectShotNames(shotsFolder);
  auditShots(shotsFolder, shotNames);

  const gameEntryPoint = path.join(repoRoot, 'game', 'index.html');
  if (!fs.existsSync(gameEntryPoint)) {
    throw new Error('game/index.html is missing');
  }

  stageSubmission(repoRoot, destinationRoot, shotsFolder, shotNames);

  console.log(
    `handed in: game/ + ${shotNames.length} screenshots + dossier.json -> ${destinationRoot}`,
  );
}

run();
