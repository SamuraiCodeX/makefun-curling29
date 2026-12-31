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
 * Buat error pre-flight yang bisa dibaca manusia: sebut apa yang salah,
 * lalu satu kalimat petunjuk cara memperbaikinya. Dipakai semua pemeriksaan
 * awal supaya kegagalan tidak tampil sebagai stack trace mentah.
 */
function preflightError(problem: string, hint: string): Error {
  return new Error(`pre-flight check failed: ${problem}. ${hint}`);
}

/**
 * Pastikan sebuah path benar-benar folder yang bisa dibaca. Membedakan
 * tiga kasus yang sebelumnya tercampur: path tidak ada, path ada tapi
 * berupa berkas, dan folder ada tapi tidak bisa dibaca proses ini.
 */
function ensureReadableDirectory(folderPath: string, label: string, hint: string): void {
  let folderStat: fs.Stats;
  try {
    folderStat = fs.statSync(folderPath);
  } catch {
    throw preflightError(`${label} is missing (looked in ${folderPath})`, hint);
  }
  if (!folderStat.isDirectory()) {
    throw preflightError(`${label} exists but is not a directory (${folderPath})`, hint);
  }
  try {
    fs.accessSync(folderPath, fs.constants.R_OK | fs.constants.X_OK);
  } catch {
    throw preflightError(`${label} is not readable (${folderPath})`, hint);
  }
}

/**
 * Pastikan sebuah path adalah berkas reguler yang tidak kosong, lalu
 * kembalikan ukurannya dalam byte. Berkas kosong hampir selalu berarti
 * ekspor/capture yang gagal, jadi lebih baik berhenti di sini dengan
 * pesan jelas daripada menyerahkan dossier yang rusak ke grader.
 */
function ensureNonEmptyFile(filePath: string, label: string, hint: string): number {
  let fileStat: fs.Stats;
  try {
    fileStat = fs.statSync(filePath);
  } catch {
    throw preflightError(`${label} is missing (looked in ${filePath})`, hint);
  }
  if (!fileStat.isFile()) {
    throw preflightError(`${label} exists but is not a regular file (${filePath})`, hint);
  }
  if (fileStat.size === 0) {
    throw preflightError(`${label} is empty (0 bytes)`, hint);
  }
  return fileStat.size;
}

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
  ensureReadableDirectory(
    shotsFolder,
    'screenshots/',
    'Create a screenshots/ folder next to main.ts and put 3 or 4 JPEG/PNG captures in it.',
  );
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
    const found = shotNames.length === 0 ? 'none' : shotNames.join(', ');
    throw preflightError(
      `screenshots/ must hold ${FEWEST_SHOTS} or ${MOST_SHOTS} images, found ${shotNames.length} (${found})`,
      'Add or remove captures so exactly 3 or 4 image files remain, then run again.',
    );
  }
  for (const shotName of shotNames) {
    if (!ALLOWED_SHOT_EXTENSION.test(shotName)) {
      throw preflightError(
        `screenshots/${shotName} is not a JPEG or PNG`,
        'Convert it to .jpg or .png, or remove it from screenshots/.',
      );
    }
    const shotBytes = ensureNonEmptyFile(
      path.join(shotsFolder, shotName),
      `screenshots/${shotName}`,
      'Re-capture this screenshot; a 0-byte or non-file entry cannot be graded.',
    );
    if (shotBytes > SCREENSHOT_BYTE_CEILING) {
      throw preflightError(
        `screenshots/${shotName} is ${shotBytes} bytes (max ${SCREENSHOT_BYTE_CEILING})`,
        'Re-export it at a smaller size or higher compression, then run again.',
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

  ensureNonEmptyFile(
    path.join(repoRoot, 'game', 'index.html'),
    'game/index.html',
    'The game entry point must exist and be non-empty before anything is copied.',
  );

  stageSubmission(repoRoot, destinationRoot, shotsFolder, shotNames);

  console.log(
    `handed in: game/ + ${shotNames.length} screenshots + dossier.json -> ${destinationRoot}`,
  );
}

// Kegagalan pre-flight adalah kesalahan masukan yang bisa diperbaiki,
// bukan bug program: cetak pesannya saja ke stderr dan keluar dengan
// kode 1, tanpa stack trace. Error tak terduga lain diteruskan apa
// adanya supaya jejak debug-nya tidak hilang.
try {
  run();
} catch (error) {
  if (error instanceof Error && error.message.startsWith('pre-flight check failed:')) {
    console.error(error.message);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
