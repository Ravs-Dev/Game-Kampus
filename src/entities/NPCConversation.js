const hasAny = (text, words) => words.some((word) => text.includes(word));

export function answerNpcQuestion(profile, question) {
  const text = question.toLowerCase().trim();
  const name = profile?.name ?? 'teman';

  if (!text) {
    return 'Coba tulis pertanyaanmu dulu, ya.';
  }

  if (hasAny(text, ['halo', 'hai', 'hello', 'sapa', 'nama'])) {
    return `Aku ${name}, ${profile.role} yang sedang mengambil program ${profile.study}.`;
  }

  if (hasAny(text, ['lantai', 'tingkat', 'floor', 'gedung', 'bangunan', 'kampus', 'denah'])) {
    return 'Di denah ini ada beberapa massa gedung kampus dan bangunan utama dimodelkan sampai 4 lantai. Ikuti jalan utama untuk berpindah antar area.';
  }

  if (hasAny(text, ['perpustakaan', 'buku', 'literasi', 'baca'])) {
    return 'Untuk mencari perpustakaan, cek area gedung utama dan papan informasi di dalam kampus. Nanti penanda ruang bisa ditambahkan ke denah ini.';
  }

  if (hasAny(text, ['kantin', 'makan', 'minum', 'kopi'])) {
    return 'Kantin biasanya paling ramai saat jam istirahat. Coba kelilingi area jalan utama dan cari area terbuka di sekitar gedung.';
  }

  if (hasAny(text, ['kelas', 'ruang', 'kuliah', 'laboratorium', 'lab'])) {
    return 'Ruang kelas dan laboratorium berada di dalam gedung. Kamu bisa mendekati gedung yang ingin dicek untuk melihat informasi singkatnya.';
  }

  if (hasAny(text, ['jurusan', 'prodi', 'fakultas', 'kuliah', 'belajar'])) {
    return `Aku mengambil ${profile.study}. Di kampus ini ada lingkungan FKIP dan FSTIK dengan banyak pilihan bidang belajar.`;
  }

  if (hasAny(text, ['terima kasih', 'makasih', 'thanks'])) {
    return 'Sama-sama! Kalau masih penasaran, tanya lagi saja.';
  }

  if (hasAny(text, ['siapa kamu', 'kamu siapa', 'tentang kamu'])) {
    return `Aku ${name}, ${profile.role}. Aku sedang berjalan-jalan di area kampus sambil membantu mahasiswa baru.`;
  }

  return 'Pertanyaan bagus. Aku NPC offline, jadi pengetahuanku masih terbatas pada denah dan informasi umum kampus. Coba tanya tentang gedung, lantai, kelas, kantin, atau jurusan.';
}
