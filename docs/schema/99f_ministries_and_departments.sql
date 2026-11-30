-- ============================================================================
-- BEAMS · Ministries and Departments
-- Depends on: 04 (ministry)
--
-- Berea groups its church life into two kinds:
--   • Ministries  — Children's, Evangelism, Pentecost Men's, Women's, Youth…
--   • Departments — Media, Ushering, Choir & Instrumentalists, Berean Theatre
-- "Movement" and "Committee" are no longer used; anything filed under them
-- becomes a ministry.
-- ============================================================================

update ministry
set category = 'ministry'
where category is null
   or category not in ('ministry', 'department');

insert into ministry (assembly_id, name, code, category, description, is_active)
select a.id, d.name, d.code, 'department', d.description, true
from assembly a
cross join (values
  ('Media',                    'MEDIA',    'Sound, projection, livestream, photography and the church''s online presence'),
  ('Ushering',                 'USHERING', 'Welcoming worshippers, seating, offering and attendance at the door'),
  ('Choir & Instrumentalists', 'CHOIR',    'Leading the church in worship through song and music'),
  ('Berean Theatre',           'THEATRE',  'Drama and creative arts for services, outreach and special programmes')
) as d(name, code, description)
where a.slug = 'berea-english'
on conflict (assembly_id, name) do nothing;
