-- Seed "The Shattered Reach" demo world for zero-friction /demo and /world/shattered-reach experiences

insert into public.worlds (id, owner_id, slug, name, tagline, summary, era_label, is_published, is_demo)
values (
  '10000000-0000-4000-8000-000000000001',
  'demo-system-archivist',
  'shattered-reach',
  'The Shattered Reach',
  'Three rival realms bound by a broken treaty and an ash-scarred frontier.',
  'In the fourth century after the Sundering, the Sunspire Covenant, the Ironclad Directorate, and the Verdant Veil contest the obsidian borderlands of the Shattered Reach. Every oath, succession, and fallen citadel is tracked as living canon.',
  'AS',
  true,
  true
)
on conflict (id) do nothing;

-- Factions (3)
insert into public.factions (id, world_id, owner_id, name, motto, alignment, color, founded_year, dissolved_year, description, is_published)
values
  (
    '20000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    'Sunspire Covenant',
    'Light endures beyond the ash.',
    'Order / Radiant',
    '#f59e0b',
    210,
    null,
    'An aristocratic highland realm ruled by solar archons who guard the ancient astronomical libraries of Solis Gate.',
    true
  ),
  (
    '20000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    'Ironclad Directorate',
    'By forge and ledger, the frontier holds.',
    'Industrial / Expansionist',
    '#ef4444',
    265,
    null,
    'A disciplined military-mercantile coalition operating deep-foundry fortresses and rail-barges across the Obsidian Wastes.',
    true
  ),
  (
    '20000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    'Verdant Veil',
    'Roots remember what crowns forget.',
    'Pacifist / Archival',
    '#10b981',
    180,
    null,
    'A sworn pacifist order of botanists, mediators, and memory-keepers who shelter refugees beneath the canopy of Thornhaven.',
    true
  )
on conflict (id) do nothing;

-- Locations (5)
insert into public.locations (id, world_id, owner_id, controlling_faction_id, name, region, status, destroyed_year, description, is_published)
values
  (
    '30000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '20000000-0000-4000-8000-000000000001',
    'Solis Gate',
    'Sunspire Highlands',
    'Active',
    null,
    'The gilded capital of the Sunspire Covenant, built around a towering heliostat mirror.',
    true
  ),
  (
    '30000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '20000000-0000-4000-8000-000000000002',
    'Citadel of Khazara',
    'Obsidian Frontier',
    'Ruined',
    402,
    'Once the proud eastern bulwark of the Sunspire Covenant; razed to volcanic glass during the Siege of Khazara in Year 402.',
    true
  ),
  (
    '30000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '20000000-0000-4000-8000-000000000002',
    'Ashfield Basin',
    'Central Wastes',
    'Contested',
    null,
    'A windswept basalt plain separating Directorate ironworks from Covenant river valleys.',
    true
  ),
  (
    '30000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '20000000-0000-4000-8000-000000000003',
    'Thornhaven Sanctuary',
    'Emerald Canopy',
    'Active',
    null,
    'A neutral sanctuary city woven into colossal petrified banyans; weapons are strictly forbidden inside its gates.',
    true
  ),
  (
    '30000000-0000-4000-8000-000000000005',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '20000000-0000-4000-8000-000000000002',
    'Foundry Port Vael',
    'Iron Coast',
    'Active',
    null,
    'Industrial seat of the Ironclad Directorate where steam-dreadnoughts are forged.',
    true
  )
on conflict (id) do nothing;

-- Characters (8 rich interconnected characters)
insert into public.characters (id, world_id, owner_id, faction_id, name, title, status, birth_year, death_year, traits, bio, is_published)
values
  (
    '40000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '20000000-0000-4000-8000-000000000001',
    'Lord Varyn Solis',
    'High Marshal of the Sunspire',
    'Deceased',
    351,
    402,
    'Honorable, stubborn tactician, fiercely loyal to the Covenant',
    'Defender of the eastern marches. Died holding the inner bridge during the Siege of Khazara in Year 402 so civilians could evacuate.',
    true
  ),
  (
    '40000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '20000000-0000-4000-8000-000000000001',
    'Archon Lyra Vance',
    'First Speaker of Solis Gate',
    'Alive',
    368,
    null,
    'Diplomatic, calculating, wary of open war',
    'Succeeded to the Solar Chair after the Treaty of Ember. Secretly negotiates with the Verdant Veil to contain Directorate expansion.',
    true
  ),
  (
    '40000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '20000000-0000-4000-8000-000000000002',
    'General Kaelen Thorne',
    'Iron Commissar of the Wastes',
    'Alive',
    360,
    null,
    'Ruthless pragmatist, master of siege artillery',
    'Commanded the Ironclad siege engines that shattered the Citadel of Khazara in Year 402.',
    true
  ),
  (
    '40000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '20000000-0000-4000-8000-000000000003',
    'Elder Mira Oakhaven',
    'Keeper of the Verdant Vow',
    'Alive',
    342,
    null,
    'Sworn pacifist, healer, bound by the Bloodless Oath never to command violence',
    'Leader of Thornhaven Sanctuary. Took the Bloodless Oath in Year 370 and has refused every call to arm the Veil.',
    true
  ),
  (
    '40000000-0000-4000-8000-000000000005',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '20000000-0000-4000-8000-000000000002',
    'Magister Orin Kess',
    'Chief Artificer of Foundry Port Vael',
    'Alive',
    374,
    null,
    'Brilliant engineer, secretly sympathetic to Thornhaven',
    'Designed the Directorate rail-barges while quietly smuggling medical supplies to Verdant Veil refugees.',
    true
  ),
  (
    '40000000-0000-4000-8000-000000000006',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '20000000-0000-4000-8000-000000000001',
    'Captain Sera Dain',
    'Commander of the Ashfield Scouts',
    'Alive',
    381,
    null,
    'Sharp-eyed ranger, former protégé of Lord Varyn',
    'Survived the fall of Khazara and now leads the Covenant vanguard watching Ashfield Basin.',
    true
  ),
  (
    '40000000-0000-4000-8000-000000000007',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '20000000-0000-4000-8000-000000000003',
    'Talen Reed',
    'Chronicler of the Reach',
    'Alive',
    389,
    null,
    'Meticulous historian, apolitical archivist',
    'Travels between Solis Gate and Foundry Port Vael recording sworn testimonies of the border wars.',
    true
  ),
  (
    '40000000-0000-4000-8000-000000000008',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '20000000-0000-4000-8000-000000000002',
    'Vexis Calder',
    'Directorate Envoy',
    'Deceased',
    348,
    399,
    'Cunning negotiator, architect of the Ember Accord',
    'Assassinated en route from Solis Gate in Year 399, sparking the diplomatic collapse that led to the Siege of Khazara.',
    true
  )
on conflict (id) do nothing;

-- Relationships (7)
insert into public.character_relationships (id, world_id, owner_id, source_character_id, target_character_id, relation_type, notes, is_published)
values
  (
    '50000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '40000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000006',
    'Mentor',
    'Varyn trained Sera Dain from her earliest campaign on the frontier.',
    true
  ),
  (
    '50000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '40000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000003',
    'Rival',
    'Bitter battlefield adversaries culminating at the Siege of Khazara.',
    true
  ),
  (
    '50000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '40000000-0000-4000-8000-000000000002',
    '40000000-0000-4000-8000-000000000004',
    'Secret Ally',
    'Maintain a covert courier pact to protect Thornhaven neutrality.',
    true
  ),
  (
    '50000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '40000000-0000-4000-8000-000000000005',
    '40000000-0000-4000-8000-000000000004',
    'Informant',
    'Orin secretly warns Elder Mira ahead of Directorate troop movements.',
    true
  ),
  (
    '50000000-0000-4000-8000-000000000005',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '40000000-0000-4000-8000-000000000003',
    '40000000-0000-4000-8000-000000000005',
    'Commander',
    'Kaelen relies on Orin''s foundry artillery to hold the border.',
    true
  ),
  (
    '50000000-0000-4000-8000-000000000006',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '40000000-0000-4000-8000-000000000002',
    '40000000-0000-4000-8000-000000000008',
    'Treaty Partner',
    'Co-signed the Ember Accord in Year 392 before Vexis''s assassination.',
    true
  ),
  (
    '50000000-0000-4000-8000-000000000007',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '40000000-0000-4000-8000-000000000007',
    '40000000-0000-4000-8000-000000000006',
    'Chronicler',
    'Talen documented Sera''s eyewitness account of the evacuation of Khazara.',
    true
  )
on conflict (id) do nothing;

-- Established Canon Events (6 clean historical events — zero contradictions initially)
insert into public.events (id, world_id, owner_id, location_id, title, year, category, summary, is_flashback, is_published)
values
  (
    '60000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '30000000-0000-4000-8000-000000000004',
    'The Bloodless Oath of Thornhaven',
    370,
    'Cultural',
    'Elder Mira Oakhaven binds the Verdant Veil to perpetual pacifism, declaring Thornhaven Sanctuary a weapon-free refuge for all peoples.',
    false,
    true
  ),
  (
    '60000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '30000000-0000-4000-8000-000000000001',
    'Signing of the Ember Accord',
    392,
    'Diplomatic',
    'Archon Lyra Vance and Envoy Vexis Calder ratify a decade-long trade and border truce between the Sunspire Covenant and the Ironclad Directorate.',
    false,
    true
  ),
  (
    '60000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '30000000-0000-4000-8000-000000000003',
    'Assassination of Envoy Vexis Calder',
    399,
    'Political',
    'Vexis Calder is slain crossing Ashfield Basin while returning from Solis Gate. Both realms trade accusations, collapsing the Ember Accord.',
    false,
    true
  ),
  (
    '60000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '30000000-0000-4000-8000-000000000002',
    'The Siege of Khazara',
    402,
    'Battle',
    'General Kaelen Thorne''s siege artillery reduces the Citadel of Khazara to volcanic glass. Lord Varyn Solis falls defending the inner bridge while Captain Sera Dain evacuates the garrison.',
    false,
    true
  ),
  (
    '60000000-0000-4000-8000-000000000005',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '30000000-0000-4000-8000-000000000004',
    'The Sanctuary Conclave',
    403,
    'Diplomatic',
    'Refugees from Khazara reach Thornhaven Sanctuary. Elder Mira brokers a secret intelligence channel with Archon Lyra Vance.',
    false,
    true
  ),
  (
    '60000000-0000-4000-8000-000000000006',
    '10000000-0000-4000-8000-000000000001',
    'demo-system-archivist',
    '30000000-0000-4000-8000-000000000005',
    'Commissioning of the Iron Barges',
    404,
    'Industrial',
    'Magister Orin Kess launches three armored rail-barges at Foundry Port Vael to supply General Thorne''s forward camps near Ashfield Basin.',
    false,
    true
  )
on conflict (id) do nothing;

-- Event Participants
insert into public.event_participants (id, world_id, owner_id, event_id, character_id, role)
values
  ('70000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'demo-system-archivist', '60000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000004', 'Oathgiver'),
  ('70000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'demo-system-archivist', '60000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000002', 'Signatory'),
  ('70000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'demo-system-archivist', '60000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000008', 'Signatory'),
  ('70000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 'demo-system-archivist', '60000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000008', 'Victim'),
  ('70000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', 'demo-system-archivist', '60000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000001', 'Defender (Fallen)'),
  ('70000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000001', 'demo-system-archivist', '60000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000003', 'Besieging Commander'),
  ('70000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000001', 'demo-system-archivist', '60000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000006', 'Evacuation Leader'),
  ('70000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000001', 'demo-system-archivist', '60000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000004', 'Host'),
  ('70000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000001', 'demo-system-archivist', '60000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000002', 'Envoy'),
  ('70000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000001', 'demo-system-archivist', '60000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000007', 'Chronicler'),
  ('70000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000001', 'demo-system-archivist', '60000000-0000-4000-8000-000000000006', '40000000-0000-4000-8000-000000000005', 'Chief Architect')
on conflict (id) do nothing;
