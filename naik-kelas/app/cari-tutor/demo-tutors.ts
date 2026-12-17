export type DemoTutor = {
  id: string;
  user_id: string;
  headline: string;
  teaching_bio: string;
  subjects: string[];
  teaching_mode: string;
  hourly_rate: number;
  verification_status: string;
  years_experience: number;
  average_rating: number;
  total_reviews: number;
  rating: number;
  total_sessions: number;
  is_accepting_students: boolean;
  isDemo: true;
  profile: {
    id: string;
    full_name: string;
    university: string;
    study_program: string;
    semester: number;
    location_name: string;
    avatar_url: string;
  };
  meetingPoints: {
    id: string;
    name: string;
    description: string;
    latitude: number;
    longitude: number;
    isPrimary: boolean;
  }[];
};

const firstNames = [
  "Alya",
  "Bima",
  "Citra",
  "Dimas",
  "Eka",
  "Farhan",
  "Gita",
  "Hanif",
  "Intan",
  "Jovan",
  "Kirana",
  "Luthfi",
  "Maya",
];

const lastNames = [
  "Pratama",
  "Putri",
  "Saputra",
  "Wibowo",
  "Mahendra",
];

const cities = [
  { name: "Jakarta", university: "Universitas Indonesia", lat: -6.1751, lon: 106.865 },
  { name: "Bandung", university: "Institut Teknologi Bandung", lat: -6.9175, lon: 107.6191 },
  { name: "Yogyakarta", university: "Universitas Gadjah Mada", lat: -7.7956, lon: 110.3695 },
  { name: "Surabaya", university: "Institut Teknologi Sepuluh Nopember", lat: -7.2575, lon: 112.7521 },
  { name: "Malang", university: "Universitas Brawijaya", lat: -7.9666, lon: 112.6326 },
  { name: "Semarang", university: "Universitas Diponegoro", lat: -6.9667, lon: 110.4167 },
  { name: "Medan", university: "Universitas Sumatera Utara", lat: 3.5952, lon: 98.6722 },
  { name: "Makassar", university: "Universitas Hasanuddin", lat: -5.1477, lon: 119.4327 },
  { name: "Denpasar", university: "Universitas Udayana", lat: -8.65, lon: 115.2167 },
  { name: "Palembang", university: "Universitas Sriwijaya", lat: -2.9761, lon: 104.7754 },
  { name: "Balikpapan", university: "Institut Teknologi Kalimantan", lat: -1.2379, lon: 116.8529 },
  { name: "Banjarmasin", university: "Universitas Lambung Mangkurat", lat: -3.3186, lon: 114.5944 },
  { name: "Pontianak", university: "Universitas Tanjungpura", lat: -0.0263, lon: 109.3425 },
  { name: "Manado", university: "Universitas Sam Ratulangi", lat: 1.4748, lon: 124.8421 },
  { name: "Padang", university: "Universitas Andalas", lat: -0.9471, lon: 100.4172 },
];

const subjects = [
  "Matematika",
  "Bahasa Inggris",
  "Bahasa Jepang",
  "Bahasa Indonesia",
  "Pemrograman Python",
  "Data Analysis",
  "AI dan Machine Learning",
  "Desain UI/UX",
  "Desain Grafis",
  "Akuntansi",
  "Digital Marketing",
  "Public Speaking",
  "Pengembangan Karier",
  "Persiapan CV dan Wawancara",
  "Microsoft Excel",
  "Fotografi",
  "Menulis Kreatif",
  "Fisika",
  "Kimia",
  "Statistika",
  "Bahasa Mandarin",
  "Bahasa Korea",
  "Kewirausahaan",
  "Manajemen Proyek",
  "Workshop Pengembangan Karier",
  "Webinar Persiapan Kerja",
  "Bootcamp Data Analyst",
  "Bootcamp Digital Marketing",
  "Pelatihan Intensif UI/UX",
  "Workshop Public Speaking",
  "Konsultasi Perencanaan Karier",
  "Personal Branding dan LinkedIn",
  "Portofolio Profesional",
  "Simulasi Wawancara Kerja",
  "Sertifikasi Profesional",
  "Kepemimpinan dan Networking",
];

const modes = ["online", "offline", "both"];

const femaleAvatarPaths = [
  "/tutor-avatars/woman-01.jpg",
  "/tutor-avatars/woman-02.jpg",
  "/tutor-avatars/woman-03.jpg",
  "/tutor-avatars/woman-04.jpg",
  "/tutor-avatars/woman-05.jpg",
  "/tutor-avatars/woman-06.jpg",
  "/tutor-avatars/woman-07.jpg",
];

const maleAvatarPaths = [
  "/tutor-avatars/man-01.jpg",
  "/tutor-avatars/man-02.jpg",
  "/tutor-avatars/man-03.jpg",
  "/tutor-avatars/man-04.jpg",
  "/tutor-avatars/man-05.jpg",
  "/tutor-avatars/man-06.jpg",
  "/tutor-avatars/man-07.jpg",
];

const femaleFirstNames = new Set([
  "Alya",
  "Citra",
  "Gita",
  "Intan",
  "Kirana",
  "Maya",
]);

function getDemoAvatar(index: number): string {
  const firstName = firstNames[index % firstNames.length];
  const avatarSet = femaleFirstNames.has(firstName)
    ? femaleAvatarPaths
    : maleAvatarPaths;

  return avatarSet[(index + Math.floor(index / firstNames.length)) % avatarSet.length];
}

export const DEMO_TUTORS: DemoTutor[] = Array.from(
  { length: 65 },
  (_, index) => {
    const number = index + 1;
    const id = `demo-tutor-${String(number).padStart(3, "0")}`;
    const city = cities[index % cities.length];
    const subject = subjects[(index * 7) % subjects.length];
    const tutorSubjects = [subject];

    if (index % 3 === 0) {
      const additionalSubject = subjects[(index * 7 + 5) % subjects.length];
      if (additionalSubject !== subject) {
        tutorSubjects.push(additionalSubject);
      }
    }

    const rating = Number((4.1 + ((index * 7) % 10) / 10).toFixed(1));
    const hourlyRate = 30000 + ((index * 17000) % 170000);
    const latitudeOffset = ((index % 5) - 2) * 0.003;
    const longitudeOffset = ((Math.floor(index / 5) % 5) - 2) * 0.003;

    return {
      id,
      user_id: `demo-user-${String(number).padStart(3, "0")}`,
      headline: `Tutor ${subject} dengan metode belajar yang praktis`,
      teaching_bio: `Saya membantu siswa memahami ${tutorSubjects.join(" dan ")} melalui latihan bertahap dan materi yang disesuaikan dengan tujuan belajar.`,
      subjects: tutorSubjects,
      teaching_mode: modes[index % modes.length],
      hourly_rate: hourlyRate,
      verification_status: "approved",
      years_experience: 1 + (index % 12),
      average_rating: rating,
      total_reviews: 2 + ((index * 11) % 83),
      rating,
      total_sessions: 3 + ((index * 13) % 120),
      is_accepting_students: true,
      isDemo: true,
      profile: {
        id: `demo-user-${String(number).padStart(3, "0")}`,
        full_name: `${firstNames[index % firstNames.length]} ${lastNames[Math.floor(index / firstNames.length)]}`,
        university: city.university,
        study_program: subject,
        semester: 1 + (index % 8),
        location_name: city.name,
        avatar_url: getDemoAvatar(index),
      },
      meetingPoints: [
        {
          id: `demo-meeting-${String(number).padStart(3, "0")}`,
          name: `Ruang belajar publik, ${city.name}`,
          description: `Contoh titik temu publik di ${city.name}; bukan alamat pribadi tutor.`,
          latitude: city.lat + latitudeOffset,
          longitude: city.lon + longitudeOffset,
          isPrimary: true,
        },
      ],
    };
  },
);
