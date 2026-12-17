-- ============================================================
-- BE-OL
-- 0004_seed_subjects.sql
--
-- Initial subject and skill catalog
-- ============================================================


-- ============================================================
-- MAIN CATEGORIES
-- ============================================================

insert into public.subjects (
  name,
  slug,
  description
)
values
  (
    'Matematika',
    'matematika',
    'Materi matematika untuk kebutuhan akademik dan pembelajaran umum.'
  ),
  (
    'Statistika',
    'statistika',
    'Materi statistika, probabilitas, analisis data, dan metode statistik.'
  ),
  (
    'Pemrograman',
    'pemrograman',
    'Bahasa pemrograman dan konsep dasar hingga lanjutan.'
  ),
  (
    'Data Science',
    'data-science',
    'Analisis data, machine learning, data processing, dan bidang terkait.'
  ),
  (
    'Microsoft Office',
    'microsoft-office',
    'Pembelajaran Microsoft Excel, Word, PowerPoint, dan tools produktivitas.'
  ),
  (
    'Desain',
    'desain',
    'Desain grafis, UI/UX, dan tools desain digital.'
  ),
  (
    'Bahasa',
    'bahasa',
    'Pembelajaran bahasa untuk kebutuhan akademik dan umum.'
  ),
  (
    'AI dan Machine Learning',
    'ai-machine-learning',
    'Pembelajaran kecerdasan buatan, machine learning, dan penerapannya.'
  ),
  (
    'Pengembangan Karier',
    'pengembangan-karier',
    'Persiapan karier, CV, wawancara, portofolio, dan pengembangan profesional.'
  ),
  (
    'Workshop dan Pelatihan',
    'workshop-pelatihan',
    'Workshop, pelatihan intensif, bootcamp, dan pembelajaran berbasis praktik.'
  )
on conflict (slug) do nothing;


-- ============================================================
-- MATEMATIKA
-- ============================================================

insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'Kalkulus',
  'matematika-kalkulus',
  'Kalkulus diferensial, integral, dan aplikasi kalkulus.'
from public.subjects
where slug = 'matematika'
on conflict (slug) do nothing;


insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'Aljabar',
  'matematika-aljabar',
  'Aljabar dasar dan konsep aljabar untuk pembelajaran akademik.'
from public.subjects
where slug = 'matematika'
on conflict (slug) do nothing;


insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'Matematika Diskrit',
  'matematika-diskrit',
  'Logika, himpunan, kombinatorika, graf, dan konsep matematika diskrit.'
from public.subjects
where slug = 'matematika'
on conflict (slug) do nothing;


-- ============================================================
-- STATISTIKA
-- ============================================================

insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'Statistika Dasar',
  'statistika-dasar',
  'Konsep dasar statistika deskriptif dan inferensial.'
from public.subjects
where slug = 'statistika'
on conflict (slug) do nothing;


insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'Probabilitas',
  'statistika-probabilitas',
  'Konsep peluang, distribusi probabilitas, dan penerapannya.'
from public.subjects
where slug = 'statistika'
on conflict (slug) do nothing;


insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'Regresi Linear',
  'statistika-regresi-linear',
  'Regresi linear sederhana dan berganda serta interpretasi model.'
from public.subjects
where slug = 'statistika'
on conflict (slug) do nothing;


insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'Uji Hipotesis',
  'statistika-uji-hipotesis',
  'Pengujian hipotesis statistik dan interpretasi hasil pengujian.'
from public.subjects
where slug = 'statistika'
on conflict (slug) do nothing;


-- ============================================================
-- PEMROGRAMAN
-- ============================================================

insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'Python',
  'pemrograman-python',
  'Pemrograman Python dari dasar hingga tingkat lanjutan.'
from public.subjects
where slug = 'pemrograman'
on conflict (slug) do nothing;


insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'Java',
  'pemrograman-java',
  'Pemrograman Java dan konsep object-oriented programming.'
from public.subjects
where slug = 'pemrograman'
on conflict (slug) do nothing;


insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'JavaScript',
  'pemrograman-javascript',
  'Pemrograman JavaScript untuk web dan aplikasi.'
from public.subjects
where slug = 'pemrograman'
on conflict (slug) do nothing;


insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'SQL',
  'pemrograman-sql',
  'Query database, relational database, dan pengolahan data menggunakan SQL.'
from public.subjects
where slug = 'pemrograman'
on conflict (slug) do nothing;


-- ============================================================
-- DATA SCIENCE
-- ============================================================

insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'Data Analysis',
  'data-science-data-analysis',
  'Analisis data eksploratif dan interpretasi data.'
from public.subjects
where slug = 'data-science'
on conflict (slug) do nothing;


insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'Machine Learning',
  'data-science-machine-learning',
  'Konsep dan penerapan machine learning.'
from public.subjects
where slug = 'data-science'
on conflict (slug) do nothing;


insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'Pandas',
  'data-science-pandas',
  'Pengolahan dan analisis data menggunakan library Pandas.'
from public.subjects
where slug = 'data-science'
on conflict (slug) do nothing;


insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'Visualisasi Data',
  'data-science-visualisasi-data',
  'Visualisasi data menggunakan berbagai tools dan teknik.'
from public.subjects
where slug = 'data-science'
on conflict (slug) do nothing;


-- ============================================================
-- MICROSOFT OFFICE
-- ============================================================

insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'Microsoft Excel',
  'microsoft-office-excel',
  'Spreadsheet, formula, pivot table, dan analisis data menggunakan Excel.'
from public.subjects
where slug = 'microsoft-office'
on conflict (slug) do nothing;


insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'Microsoft Word',
  'microsoft-office-word',
  'Pengolahan dokumen menggunakan Microsoft Word.'
from public.subjects
where slug = 'microsoft-office'
on conflict (slug) do nothing;


insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'Microsoft PowerPoint',
  'microsoft-office-powerpoint',
  'Pembuatan presentasi menggunakan Microsoft PowerPoint.'
from public.subjects
where slug = 'microsoft-office'
on conflict (slug) do nothing;


-- ============================================================
-- DESAIN
-- ============================================================

insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'Canva',
  'desain-canva',
  'Desain digital menggunakan Canva.'
from public.subjects
where slug = 'desain'
on conflict (slug) do nothing;


insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'UI/UX',
  'desain-ui-ux',
  'User interface dan user experience design.'
from public.subjects
where slug = 'desain'
on conflict (slug) do nothing;


insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'Desain Grafis',
  'desain-grafis',
  'Konsep dan praktik desain grafis.'
from public.subjects
where slug = 'desain'
on conflict (slug) do nothing;


-- ============================================================
-- BAHASA
-- ============================================================

insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'Bahasa Inggris',
  'bahasa-inggris',
  'Pembelajaran Bahasa Inggris untuk akademik dan umum.'
from public.subjects
where slug = 'bahasa'
on conflict (slug) do nothing;


insert into public.subjects (
  parent_id,
  name,
  slug,
  description
)
select
  id,
  'Bahasa Indonesia',
  'bahasa-indonesia',
  'Pembelajaran Bahasa Indonesia untuk akademik dan umum.'
from public.subjects
where slug = 'bahasa'
on conflict (slug) do nothing;


-- ============================================================
-- VERIFY SEED
-- ============================================================

select
  child.id,
  child.name,
  child.slug,
  parent.name as parent_name
from public.subjects child
left join public.subjects parent
  on parent.id = child.parent_id
order by
  coalesce(parent.name, child.name),
  child.name;