/**
 * ARTISAN ADMIN PORTAL — Realistic Rajasthan Mock Dataset & Config-Driven Schemas
 * Counts: 40 Artisans, 12 SHGs, 10 CSCs, 15 Gram Panchayats, 8 NGOs, 6 Handicraft Offices.
 */

import type {
  AdminEntityRecord,
  AuditLogEntry,
  EntityModuleConfig,
  EntityStatus,
  EntityType,
} from "../types/index.ts";

export const RAJASTHAN_DISTRICTS = [
  "Jaipur",
  "Kota",
  "Jodhpur",
  "Udaipur",
  "Bikaner",
  "Barmer",
] as const;

export const RAJASTHAN_CRAFTS = [
  "Blue Pottery",
  "Bandhani",
  "Kota Doria",
  "Block Print",
  "Leather Juttis",
  "Miniature Painting",
  "Wood Carving",
] as const;

const DISTRICT_BLOCKS: Record<string, string[]> = {
  Jaipur: ["Sanganer", "Bagru", "Bassi", "Amer", "Chomu"],
  Kota: ["Kaithoon", "Ladpura", "Sangod", "Ramganj Mandi"],
  Jodhpur: ["Mandore", "Luni", "Osian", "Pipar City"],
  Udaipur: ["Gogunda", "Mavli", "Vallabhnagar", "Girwa"],
  Bikaner: ["Kolayat", "Nokha", "Lunkaransar", "Dungargarh"],
  Barmer: ["Chohtan", "Balotra", "Siwana", "Sindhari"],
};

const ARTISAN_NAMES = [
  "Meera Devi Kumhar", "Rameshwar Lal Prajapat", "Savitri Devi Khatri", "Abdul Rahim Chippa",
  "Kailash Chand Verma", "Kamla Bai Bunkar", "Harishanker Joshi", "Fatima Begum Ansari",
  "Bhawani Singh Rathore", "Geeta Devi Meghwal", "Shyamlal Suthar", "Nandini Sharma",
  "Iqbal Hussain Usta", "Laxmi Kanwar", "Chunnilal Mochi", "Rekha Bai Saini",
  "Mahesh Kumar Jangid", "Rukhsana Bano", "Dineshwar Mali", "Santosh Devi Solanki",
  "Prakash Chandra Darzi", "Hema Kumari Gujjar", "Narayan Das Vaishnav", "Bhanwari Devi",
  "Salim Khan Rangrez", "Poonam Kanwar", "Gopal Lal Tailor", "Kesar Bai Chauhan",
  "Jitendra Singh Shekhawat", "Anokhi Devi Bairwa", "Omprakash Kumawat", "Zoya Akhtar Chippa",
  "Babulal Regar", "Sunita Devi Bishnoi", "Raghuveer Prasad Sharma", "Shabana Parveen",
  "Motiram Suthar", "Kavita Devi Jat", "Ashok Kumar Tak", "Madhu Bala Agarwal",
];

const SHG_NAMES = [
  "Sanganer Mahila Shilp SHG", "Kaithoon Doria Bunkar Samuh", "Marwar Bandhani Sakhi SHG",
  "Mewar Kala Sangam SHG", "Thar Hasthshilp Mahila Mandal", "Bikaner Usta & Terracotta Group",
  "Bagru Prakritik Rang SHG", "Luni Leather Jutti Collective", "Amer Neela Kumbhar Samuh",
  "Chohtan Kashidakari SHG", "Gogunda Kashtha Kala Group", "Pipar Chunri Weavers SHG",
];

const CSC_NAMES = [
  "Sanganer Digital Seva CSC", "Kaithoon Bazaar e-Mitra CSC", "Mandore Craft Assist CSC",
  "Gogunda Gramin Seva CSC", "Kolayat Artisan Kendra CSC", "Chohtan Border Digital CSC",
  "Bagru Print Cluster CSC", "Luni Artisans CSC Center", "Nokha Desert Craft CSC",
  "Amer Heritage CSC Point",
];

const GP_NAMES = [
  "Bagru Kalan Gram Panchayat", "Kaithoon Gram Panchayat", "Salawas Gram Panchayat",
  "Delwara Gram Panchayat", "Deshnok Gram Panchayat", "Bisala Gram Panchayat",
  "Kaladera Gram Panchayat", "Sultanpur Gram Panchayat", "Pipar Gaon Gram Panchayat",
  "Gogunda Gram Panchayat", "Gajner Gram Panchayat", "Gadra Road Gram Panchayat",
  "Bassi Khas Gram Panchayat", "Sangod Gram Panchayat", "Osian Gram Panchayat",
];

const NGO_NAMES = [
  "Rajasthan Craft Livelihood Trust", "Marudhara Women Artisans Foundation",
  "Hadoti Handloom Heritage Society", "Thar Rural Artisan Welfare NGO",
  "Mewar Folk Art & Culture Guild", "Desert Craft Empowerment Collective",
  "Jaipur Loom & Clay Initiative", "Western Rajasthan Skill Seva Sansthan",
];

const OFFICE_NAMES = [
  "Jaipur District Handicrafts Facilitation Office",
  "Kota Handloom & Kota Doria Cluster Office",
  "Jodhpur Artisans Development & GI Office",
  "Udaipur Tribal & Folk Craft Office",
  "Bikaner Desert Craft Artisans Wing",
  "Barmer Rural Textiles & Embroidery Cell",
];

const MONTHS = [
  "2026-07-08", "2026-08-14", "2026-09-19", "2026-10-12", "2026-11-16", "2026-12-03",
];

function statusForIndex(i: number): EntityStatus {
  if (i % 6 === 0) return "Pending";
  if (i % 13 === 0) return "Rejected";
  if (i % 17 === 0) return "Suspended";
  return "Verified";
}

function dateForIndex(i: number): string {
  const base = MONTHS[i % MONTHS.length];
  const day = String(((i * 3) % 27) + 1).padStart(2, "0");
  return `${base.slice(0, 8)}${day}`;
}

function phoneForIndex(seed: number): string {
  return `+91 98${String(10000000 + seed * 13789).slice(0, 8)}`;
}

function buildDocs(prefix: string, idx: number, status: EntityStatus): AdminEntityRecord["documents"] {
  const verified = status === "Verified";
  return [
    {
      id: `doc-${prefix}-${idx}-1`,
      title: "Identity / Artisan Pehchan Proof",
      documentCode: `RJ-ID-${1000 + idx * 7}`,
      verified,
      uploadedOn: dateForIndex(idx),
    },
    {
      id: `doc-${prefix}-${idx}-2`,
      title: "Cluster / Registration Certificate",
      documentCode: `RJ-CL-${2200 + idx * 11}`,
      verified: status === "Verified" || status === "Suspended",
      uploadedOn: dateForIndex(idx + 1),
    },
  ];
}

export function createInitialMockEntities(): AdminEntityRecord[] {
  // Create institutional entities first so every artisan links deterministically
  const offices: AdminEntityRecord[] = OFFICE_NAMES.map((name, i) => {
    const district = RAJASTHAN_DISTRICTS[i % RAJASTHAN_DISTRICTS.length];
    const block = DISTRICT_BLOCKS[district][0];
    const status: EntityStatus = i === 5 ? "Pending" : "Verified";
    return {
      id: `HO-${String(i + 1).padStart(3, "0")}`,
      type: "handicraft_office",
      name,
      district,
      block,
      contact: phoneForIndex(700 + i),
      email: `office.${district.toLowerCase()}@artisan-rj.demo`,
      status,
      registeredOn: dateForIndex(i),
      officeCode: `DHO-${district.slice(0, 3).toUpperCase()}-0${i + 1}`,
      officerInCharge: ["R. K. Sharma", "Meenakshi Rathore", "V. S. Bhati", "P. K. Meena", "S. L. Swami", "A. K. Jain"][i],
      jurisdictionDistricts: [district],
      linkedEntities: [],
      documents: buildDocs("ho", i, status),
      timeline: [
        {
          id: `tl-ho-${i}`,
          timestamp: `${dateForIndex(i)}T10:15:00Z`,
          actor: "ADM-001",
          action: status === "Verified" ? "Verified District Node" : "Awaiting Inspection",
        },
      ],
    };
  });

  const ngos: AdminEntityRecord[] = NGO_NAMES.map((name, i) => {
    const district = RAJASTHAN_DISTRICTS[i % RAJASTHAN_DISTRICTS.length];
    const block = DISTRICT_BLOCKS[district][1 % DISTRICT_BLOCKS[district].length];
    const status: EntityStatus = i % 4 === 3 ? "Pending" : "Verified";
    const office = offices[i % offices.length];
    const rec: AdminEntityRecord = {
      id: `NGO-${String(i + 1).padStart(3, "0")}`,
      type: "ngo",
      name,
      district,
      block,
      contact: phoneForIndex(600 + i),
      email: `contact@ngo${i + 1}.artisan.demo`,
      status,
      registeredOn: dateForIndex(i + 2),
      ngoRegNo: `RJ-NGO-${2018 + i}-0${i + 1}`,
      focusArea: i % 2 === 0 ? "Women Weaver Empowerment" : "Natural Dye & GI Training",
      activeClusters: 3 + (i % 5),
      linkedEntities: [
        { type: "handicraft_office", id: office.id, name: office.name, relation: "Supervising Office" },
      ],
      documents: buildDocs("ngo", i, status),
      timeline: [
        {
          id: `tl-ngo-${i}`,
          timestamp: `${dateForIndex(i + 2)}T11:30:00Z`,
          actor: "ADM-002",
          action: "NGO Registration Submitted",
        },
      ],
    };
    office.linkedEntities.push({ type: "ngo", id: rec.id, name: rec.name, relation: "Partner NGO" });
    return rec;
  });

  const gps: AdminEntityRecord[] = GP_NAMES.map((name, i) => {
    const district = RAJASTHAN_DISTRICTS[i % RAJASTHAN_DISTRICTS.length];
    const blocks = DISTRICT_BLOCKS[district];
    const block = blocks[i % blocks.length];
    const status = statusForIndex(i + 1);
    const office = offices[i % offices.length];
    const rec: AdminEntityRecord = {
      id: `GP-${String(i + 1).padStart(3, "0")}`,
      type: "gram_panchayat",
      name,
      district,
      block,
      contact: phoneForIndex(500 + i),
      email: `sarpanch.${block.toLowerCase().replace(/\s+/g, "")}@gp-rj.demo`,
      status,
      registeredOn: dateForIndex(i + 3),
      panchayatCode: `GP-${district.slice(0, 3).toUpperCase()}-${101 + i}`,
      sarpanchName: ["Bheru Singh", "Kamlesh Devi", "Ramdayal Bishnoi", "Suman Meena", "Chhatar Singh"][i % 5],
      villagesCovered: 4 + (i % 7),
      linkedEntities: [
        { type: "handicraft_office", id: office.id, name: office.name, relation: "District Facilitation" },
      ],
      documents: buildDocs("gp", i, status),
      timeline: [
        {
          id: `tl-gp-${i}`,
          timestamp: `${dateForIndex(i + 3)}T09:45:00Z`,
          actor: "ADM-001",
          action: "Gram Panchayat Node Created",
        },
      ],
    };
    office.linkedEntities.push({ type: "gram_panchayat", id: rec.id, name: rec.name, relation: "Local Panchayat" });
    return rec;
  });

  const cscs: AdminEntityRecord[] = CSC_NAMES.map((name, i) => {
    const district = RAJASTHAN_DISTRICTS[i % RAJASTHAN_DISTRICTS.length];
    const block = DISTRICT_BLOCKS[district][i % DISTRICT_BLOCKS[district].length];
    const status = statusForIndex(i + 2);
    const gp = gps[i % gps.length];
    const ngo = ngos[i % ngos.length];
    const rec: AdminEntityRecord = {
      id: `CSC-${String(i + 1).padStart(3, "0")}`,
      type: "csc",
      name,
      district,
      block,
      contact: phoneForIndex(400 + i),
      email: `vle.csc${i + 1}@rj-csc.demo`,
      status,
      registeredOn: dateForIndex(i + 1),
      cscCode: `RJCSC-${4410 + i * 3}`,
      vleName: ["Rajeshwar Saini", "Anjali Kanwar", "Deepak Mali", "Farhan Khan", "Pooja Gehlot"][i % 5],
      monthlyAssistedCount: 18 + (i * 4) % 30,
      linkedEntities: [
        { type: "gram_panchayat", id: gp.id, name: gp.name, relation: "Local Gram Panchayat" },
        { type: "ngo", id: ngo.id, name: ngo.name, relation: "Supporting NGO" },
      ],
      documents: buildDocs("csc", i, status),
      timeline: [
        {
          id: `tl-csc-${i}`,
          timestamp: `${dateForIndex(i + 1)}T14:20:00Z`,
          actor: "ADM-002",
          action: "CSC Onboarding Logged",
        },
      ],
    };
    gp.linkedEntities.push({ type: "csc", id: rec.id, name: rec.name, relation: "Assigned CSC" });
    ngo.linkedEntities.push({ type: "csc", id: rec.id, name: rec.name, relation: "Digital Onboarding CSC" });
    return rec;
  });

  const shgs: AdminEntityRecord[] = SHG_NAMES.map((name, i) => {
    const district = RAJASTHAN_DISTRICTS[i % RAJASTHAN_DISTRICTS.length];
    const block = DISTRICT_BLOCKS[district][i % DISTRICT_BLOCKS[district].length];
    const status = statusForIndex(i + 3);
    const ngo = ngos[i % ngos.length];
    const gp = gps[i % gps.length];
    const csc = cscs[i % cscs.length];
    const rec: AdminEntityRecord = {
      id: `SHG-${String(i + 1).padStart(3, "0")}`,
      type: "shg",
      name,
      district,
      block,
      contact: phoneForIndex(300 + i),
      email: `shg${i + 1}@cluster.artisan.demo`,
      status,
      registeredOn: dateForIndex(i + 4),
      craft: RAJASTHAN_CRAFTS[i % RAJASTHAN_CRAFTS.length],
      memberCount: 12 + (i * 3) % 18,
      leaderName: ["Shanta Devi", "Razia Bano", "Manju Kanwar", "Kalyani Devi", "Gauri Bai", "Suman Tailor"][i % 6],
      shgFormationYear: 2019 + (i % 6),
      linkedEntities: [
        { type: "ngo", id: ngo.id, name: ngo.name, relation: "Mentoring NGO" },
        { type: "gram_panchayat", id: gp.id, name: gp.name, relation: "Gram Panchayat" },
        { type: "csc", id: csc.id, name: csc.name, relation: "Assisted By CSC" },
      ],
      documents: buildDocs("shg", i, status),
      timeline: [
        {
          id: `tl-shg-${i}`,
          timestamp: `${dateForIndex(i + 4)}T12:10:00Z`,
          actor: "ADM-002",
          action: "SHG Dossier Received",
        },
      ],
    };
    ngo.linkedEntities.push({ type: "shg", id: rec.id, name: rec.name, relation: "Member SHG" });
    return rec;
  });

  const artisans: AdminEntityRecord[] = ARTISAN_NAMES.map((name, i) => {
    const district = RAJASTHAN_DISTRICTS[i % RAJASTHAN_DISTRICTS.length];
    const blocks = DISTRICT_BLOCKS[district];
    const block = blocks[i % blocks.length];
    const craft = RAJASTHAN_CRAFTS[i % RAJASTHAN_CRAFTS.length];
    const status = statusForIndex(i);
    const shg = shgs[i % shgs.length];
    const csc = cscs[i % cscs.length];
    const gp = gps[i % gps.length];
    const ngo = ngos[i % ngos.length];
    const office = offices[i % offices.length];
    const isFemale = i % 3 !== 1;
    const rec: AdminEntityRecord = {
      id: `ART-${String(i + 1).padStart(3, "0")}`,
      type: "artisan",
      name,
      district,
      block,
      contact: phoneForIndex(100 + i),
      email: `artisan${i + 1}@rj.artisan.demo`,
      status,
      registeredOn: dateForIndex(i),
      remarks: status === "Rejected" ? "Craft sample photos unclear; re-upload requested." : undefined,
      craft,
      gender: isFemale ? "Female" : "Male",
      experienceYears: 5 + ((i * 3) % 24),
      artisanCode: `RJ-ART-${202600 + i + 1}`,
      linkedEntities: [
        { type: "shg", id: shg.id, name: shg.name, relation: "SHG Collective" },
        { type: "csc", id: csc.id, name: csc.name, relation: "Enrolled Via CSC" },
        { type: "gram_panchayat", id: gp.id, name: gp.name, relation: "Gram Panchayat" },
        { type: "ngo", id: ngo.id, name: ngo.name, relation: "Partner NGO" },
        { type: "handicraft_office", id: office.id, name: office.name, relation: "Handicraft Office" },
      ],
      documents: buildDocs("art", i, status),
      timeline: [
        {
          id: `tl-art-${i}-1`,
          timestamp: `${dateForIndex(i)}T09:10:00Z`,
          actor: csc.id,
          action: "Registered via CSC Digital Intake",
        },
        ...(status !== "Pending"
          ? [
              {
                id: `tl-art-${i}-2`,
                timestamp: `${dateForIndex(i + 1)}T15:40:00Z`,
                actor: "ADM-002",
                action: `Status marked ${status}`,
              },
            ]
          : []),
      ],
    };
    if (shg.linkedEntities.length < 7) {
      shg.linkedEntities.push({ type: "artisan", id: rec.id, name: rec.name, relation: "SHG Member" });
    }
    return rec;
  });

  return [...artisans, ...shgs, ...cscs, ...gps, ...ngos, ...offices];
}

export const INITIAL_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: "AUD-1001",
    adminId: "ADM-001",
    adminName: "Aarav Rathore",
    adminRole: "super_admin",
    action: "APPROVE",
    targetType: "artisan",
    targetId: "ART-002",
    targetName: "Rameshwar Lal Prajapat",
    remarks: "Verified Jaipur Blue Pottery kiln inspection.",
    timestamp: "2026-12-09T11:20:00Z",
  },
  {
    id: "AUD-1002",
    adminId: "ADM-002",
    adminName: "Priya Chauhan",
    adminRole: "verification_officer",
    action: "REJECT",
    targetType: "artisan",
    targetId: "ART-014",
    targetName: "Laxmi Kanwar",
    remarks: "Craft sample photos unclear; re-upload requested.",
    timestamp: "2026-12-09T14:45:00Z",
  },
  {
    id: "AUD-1003",
    adminId: "ADM-001",
    adminName: "Aarav Rathore",
    adminRole: "super_admin",
    action: "SUSPEND",
    targetType: "csc",
    targetId: "CSC-009",
    targetName: "Nokha Desert Craft CSC",
    remarks: "Routine quarterly VLE audit hold.",
    timestamp: "2026-12-10T09:15:00Z",
  },
];

export const ENTITY_MODULE_CONFIGS: Record<EntityType, EntityModuleConfig> = {
  artisan: {
    type: "artisan",
    singularLabel: "Artisan",
    pluralLabel: "Artisans",
    subtitle: "Direct-from-maker craftsfolk enrolled across Rajasthan craft clusters.",
    idPrefix: "ART",
    specificFields: [
      { key: "craft", label: "Craft Specialization" },
      { key: "experienceYears", label: "Years Experience" },
      { key: "artisanCode", label: "Artisan Pehchan Code" },
    ],
    columns: [
      { key: "name", label: "Artisan", sortable: true },
      { key: "craft", label: "Craft", render: (r) => r.craft || "—" },
      { key: "district", label: "District / Block", sortable: true, render: (r) => `${r.district} · ${r.block}` },
      { key: "status", label: "Status", sortable: true },
      { key: "registeredOn", label: "Registered", sortable: true },
    ],
  },
  shg: {
    type: "shg",
    singularLabel: "SHG",
    pluralLabel: "Self Help Groups (SHGs)",
    subtitle: "Women and village craft collectives managing shared production.",
    idPrefix: "SHG",
    specificFields: [
      { key: "craft", label: "Primary Craft" },
      { key: "leaderName", label: "Group Leader" },
      { key: "memberCount", label: "Active Members" },
      { key: "shgFormationYear", label: "Formed Year" },
    ],
    columns: [
      { key: "name", label: "SHG Name", sortable: true },
      { key: "leaderName", label: "Leader", render: (r) => r.leaderName || "—" },
      { key: "district", label: "District / Block", sortable: true, render: (r) => `${r.district} · ${r.block}` },
      { key: "status", label: "Status", sortable: true },
      { key: "registeredOn", label: "Registered", sortable: true },
    ],
  },
  csc: {
    type: "csc",
    singularLabel: "CSC",
    pluralLabel: "Common Service Centres (CSCs)",
    subtitle: "Village e-Governance centres onboarding rural artisans digitally.",
    idPrefix: "CSC",
    specificFields: [
      { key: "cscCode", label: "CSC ID Code" },
      { key: "vleName", label: "VLE Coordinator" },
      { key: "monthlyAssistedCount", label: "Artisans Assisted / Mo" },
    ],
    columns: [
      { key: "name", label: "CSC Center", sortable: true },
      { key: "vleName", label: "VLE Name", render: (r) => r.vleName || "—" },
      { key: "district", label: "District / Block", sortable: true, render: (r) => `${r.district} · ${r.block}` },
      { key: "status", label: "Status", sortable: true },
      { key: "registeredOn", label: "Registered", sortable: true },
    ],
  },
  gram_panchayat: {
    type: "gram_panchayat",
    singularLabel: "Gram Panchayat",
    pluralLabel: "Gram Panchayats",
    subtitle: "Rural local-body verification and cluster endorsements.",
    idPrefix: "GP",
    specificFields: [
      { key: "panchayatCode", label: "Panchayat Code" },
      { key: "sarpanchName", label: "Sarpanch / Nodal Lead" },
      { key: "villagesCovered", label: "Villages Covered" },
    ],
    columns: [
      { key: "name", label: "Gram Panchayat", sortable: true },
      { key: "sarpanchName", label: "Sarpanch Lead", render: (r) => r.sarpanchName || "—" },
      { key: "district", label: "District / Block", sortable: true, render: (r) => `${r.district} · ${r.block}` },
      { key: "status", label: "Status", sortable: true },
      { key: "registeredOn", label: "Registered", sortable: true },
    ],
  },
  ngo: {
    type: "ngo",
    singularLabel: "NGO",
    pluralLabel: "Partner NGOs",
    subtitle: "Field training, raw-material linkage, and craft welfare NGOs.",
    idPrefix: "NGO",
    specificFields: [
      { key: "ngoRegNo", label: "NGO Reg. Number" },
      { key: "focusArea", label: "Focus Area" },
      { key: "activeClusters", label: "Active Clusters" },
    ],
    columns: [
      { key: "name", label: "NGO Organization", sortable: true },
      { key: "focusArea", label: "Focus Area", render: (r) => r.focusArea || "—" },
      { key: "district", label: "District / Block", sortable: true, render: (r) => `${r.district} · ${r.block}` },
      { key: "status", label: "Status", sortable: true },
      { key: "registeredOn", label: "Registered", sortable: true },
    ],
  },
  handicraft_office: {
    type: "handicraft_office",
    singularLabel: "Handicraft Office",
    pluralLabel: "Handicraft Offices",
    subtitle: "District handicraft offices and regional facilitation cells.",
    idPrefix: "HO",
    specificFields: [
      { key: "officeCode", label: "Office Code" },
      { key: "officerInCharge", label: "Officer In-Charge" },
    ],
    columns: [
      { key: "name", label: "Office Name", sortable: true },
      { key: "officerInCharge", label: "Officer In-Charge", render: (r) => r.officerInCharge || "—" },
      { key: "district", label: "District", sortable: true, render: (r) => `${r.district} · ${r.block}` },
      { key: "status", label: "Status", sortable: true },
      { key: "registeredOn", label: "Registered", sortable: true },
    ],
  },
};
