// Curated general reference knowledge for common Indian medicines.
// Provides discovery aliases, chemical names, plain-language educational info, and official portal links.
// Does NOT claim unverified live prices, approval dates, or gazette references.

const OFFICIAL_PORTALS = {
  cdscoDrugs: {
    name: 'CDSCO Approved Drugs Database',
    url: 'https://www.cdscoonline.gov.in/CDSCO/cdscoDrugs/',
    jurisdiction: 'India',
    description:
      'Central Drugs Standard Control Organisation database with approval info, composition, indication and manufacturer.',
  },
  cdscoNewDrugs: {
    name: 'CDSCO Approved New Drugs',
    url: 'https://cdsco.gov.in/opencms/opencms/en/Approval_new/Approved-New-Drugs/',
    jurisdiction: 'India',
    description: 'Published lists of new drugs approved by CDSCO.',
  },
  usFda: {
    name: 'US FDA Drugs@FDA',
    url: 'https://www.fda.gov/drugs/drug-approvals-and-databases/about-drugsfda',
    jurisdiction: 'USA',
    description:
      'US Food and Drug Administration database of approved drug products (for reference only; not Indian approval).',
  },
  pharmaSahiDaam: {
    name: 'NPPA Pharma Sahi Daam',
    url: 'https://nppaipdms.gov.in/NPPA/PharmaSahiDaam/searchMedicine',
    jurisdiction: 'India',
    description: 'Official NPPA portal for verifying current medicine ceiling and retail prices.',
  },
  janAushadhi: {
    name: 'PMBI Jan Aushadhi',
    url: 'https://janaushadhi.gov.in/product-portfolio/product-mrp-list',
    jurisdiction: 'India',
    description: 'Official Pradhan Mantri Bhartiya Janaushadhi Pariyojana product MRP list.',
  },
};

const SOURCE_NOTE =
  'Curated general educational summary — not a substitute for the printed package insert or medical advice.';

// Keyed by canonical sorted salt names joined with '+' (matching composition.canonicalSalt).
const KNOWLEDGE = {
  paracetamol: {
    displayName: 'Paracetamol',
    genericName: 'Paracetamol',
    chemicalName: 'N-(4-hydroxyphenyl)acetamide',
    aliases: ['pcm', 'acetaminophen', 'para', 'crocin salt', 'dolo salt'],
    exampleBrands: ['Dolo 650', 'Crocin', 'Calpol', 'Pacimol'],
    category: 'Pain relief · Fever reduction',
    route: 'Oral',
    defaultKey: 'paracetamol:650mg|tablet||',
    uses: [
      'Temporary relief of mild to moderate pain such as headache, toothache, muscle ache, or period pain.',
      'Reduction of fever.',
    ],
    sideEffects: [
      'Usually well tolerated at recommended doses.',
      'Occasional nausea or mild stomach upset.',
      'Rare allergic skin reactions; seek urgent care if rash or swelling occurs.',
    ],
    warnings: [
      'Do not exceed the recommended daily dose — overdose can cause serious liver damage.',
      'Check other cold, flu, or pain medicines so you do not accidentally take paracetamol twice.',
      'Use caution and ask a doctor if you have liver disease or drink alcohol regularly.',
    ],
    interactions: [
      'Other paracetamol-containing combination products (risk of duplicate dosing).',
      'Long-term regular use may increase the effect of warfarin (monitor INR with a doctor).',
      'Enzyme-inducing medicines (e.g., some anti-seizure drugs) may alter liver risk.',
    ],
    storage: 'Store below 30°C in a dry place, away from direct sunlight and out of reach of children.',
    prescriptionRequired:
      'Commonly OTC at standard strengths; verify pack label and strength with a pharmacist.',
  },
  'amoxicillin+clavulanic acid': {
    displayName: 'Amoxicillin + Clavulanic Acid',
    genericName: 'Amoxicillin + Clavulanic Acid',
    chemicalName:
      '(2S,5R,6R)-6-[[(2R)-2-amino-2-(4-hydroxyphenyl)acetyl]amino]-3,3-dimethyl-7-oxo-4-thia-1-azabicyclo[3.2.0]heptane-2-carboxylic acid / potassium clavulanate',
    aliases: ['amoxyclav', 'amoxiclav', 'co-amoxiclav', 'augmentin salt', 'amoxy clav'],
    exampleBrands: ['Augmentin', 'Moxikind-CV', 'Clavam', 'Amoxyclav 625'],
    category: 'Antibiotic combination',
    route: 'Oral',
    defaultKey: 'amoxicillin:500mg+clavulanic acid:125mg|tablet||',
    uses: [
      'Treatment of certain bacterial infections as prescribed by a doctor (e.g., respiratory, ear, sinus, skin, or urinary tract infections).',
      'Does not treat viral infections such as the common cold or flu.',
    ],
    sideEffects: [
      'Diarrhoea or loose stools.',
      'Nausea, vomiting, or indigestion.',
      'Mild skin rash or oral/vaginal thrush.',
    ],
    warnings: [
      'Prescription antibiotic: complete the full course exactly as directed by your doctor.',
      'Tell your doctor before taking if you have ever had an allergy to penicillin or cephalosporin antibiotics.',
      'Report persistent watery diarrhoea, yellowing of eyes/skin, or severe rash promptly.',
    ],
    interactions: [
      'Blood thinners such as warfarin (may increase bleeding risk).',
      'Methotrexate and allopurinol (may increase side effects).',
      'Oral typhoid vaccine or certain medicines affected by gut flora.',
    ],
    storage:
      'Store in a cool, dry place below 25°C. Keep tablets in their original moisture-proof blister strip.',
    prescriptionRequired:
      'Prescription required (antibiotic — Schedule H / H1 depending on product; check pack label).',
  },
  amoxicillin: {
    displayName: 'Amoxicillin',
    genericName: 'Amoxicillin',
    chemicalName:
      '(2S,5R,6R)-6-[[(2R)-2-amino-2-(4-hydroxyphenyl)acetyl]amino]-3,3-dimethyl-7-oxo-4-thia-1-azabicyclo[3.2.0]heptane-2-carboxylic acid',
    aliases: ['amoxycillin', 'amoxy', 'amox'],
    exampleBrands: ['Mox', 'Novamox', 'Amoxil'],
    category: 'Penicillin antibiotic',
    route: 'Oral',
    defaultKey: 'amoxicillin:500mg|capsule||',
    uses: [
      'Treatment of susceptible bacterial infections as prescribed by a physician.',
      'Not effective against viral illnesses.',
    ],
    sideEffects: ['Nausea', 'Mild diarrhoea', 'Skin rash'],
    warnings: [
      'Avoid if you have a known penicillin allergy.',
      'Finish the prescribed course even if symptoms improve early.',
    ],
    interactions: ['Warfarin and oral anticoagulants', 'Methotrexate', 'Probenecid'],
    storage: 'Store below 25°C in a dry place, away from light and moisture.',
    prescriptionRequired: 'Prescription required (antibiotic; check pack label).',
  },
  metformin: {
    displayName: 'Metformin',
    genericName: 'Metformin',
    chemicalName: 'N,N-dimethylimidodicarbonimidic diamide',
    aliases: ['metformin hcl', 'metformin hydrochloride', 'glycomet salt', 'glucophage'],
    exampleBrands: ['Glycomet', 'Glucophage', 'Obimet', 'Gluconorm'],
    category: 'Blood sugar control (Biguanide)',
    route: 'Oral',
    defaultKey: 'metformin:500mg|tablet||',
    uses: [
      'Helps manage blood glucose levels in adults (and selected younger patients) with type 2 diabetes mellitus, alongside diet and exercise.',
    ],
    sideEffects: [
      'Nausea, stomach upset, bloating, or diarrhoea (often improves when taken with meals).',
      'Metallic taste in the mouth.',
      'Long-term use can lower vitamin B12 levels.',
    ],
    warnings: [
      'Note release type carefully: plain (IR) and sustained/extended-release (SR/ER/XR) tablets are NOT directly interchangeable without medical guidance.',
      'Inform your doctor before contrast-dye imaging scans or surgery, or if you have kidney disease.',
      'Seek urgent care for rare signs of lactic acidosis (extreme weakness, fast breathing, severe stomach pain).',
    ],
    interactions: [
      'Iodinated contrast media used in CT/angiography scans.',
      'Excess alcohol intake.',
      'Other blood-glucose-lowering medicines (monitor for low sugar if combined).',
    ],
    storage: 'Store below 30°C in a tightly closed, moisture-protected pack.',
    prescriptionRequired: 'Prescription required (Schedule G/H depending on formulation; check pack label).',
  },
  atorvastatin: {
    displayName: 'Atorvastatin',
    genericName: 'Atorvastatin',
    chemicalName:
      '(3R,5R)-7-[2-(4-fluorophenyl)-3-phenyl-4-(phenylcarbamoyl)-5-propan-2-ylpyrrol-1-yl]-3,5-dihydroxyheptanoic acid',
    aliases: ['atorva', 'statin', 'lipitor salt'],
    exampleBrands: ['Atorva', 'Lipitor', 'Storvas', 'Tonact'],
    category: 'Cholesterol management (Statin)',
    route: 'Oral',
    defaultKey: 'atorvastatin:10mg|tablet||',
    uses: [
      'Lowers elevated LDL cholesterol and triglycerides and helps reduce cardiovascular risk when prescribed.',
    ],
    sideEffects: [
      'Mild muscle aches or joint pain.',
      'Headache or mild digestive upset.',
      'Occasional changes in liver enzyme tests.',
    ],
    warnings: [
      'Report unexplained muscle pain, tenderness, or weakness promptly.',
      'Avoid excessive grapefruit juice consumption and consult your doctor if pregnant or planning pregnancy.',
    ],
    interactions: [
      'Certain macrolide antibiotics (e.g., clarithromycin), antifungals, and ciclosporin.',
      'High-dose fibrates or colchicine (increased muscle risk).',
    ],
    storage: 'Store below 30°C in a dry place.',
    prescriptionRequired: 'Prescription required (check pack label).',
  },
  rosuvastatin: {
    displayName: 'Rosuvastatin',
    genericName: 'Rosuvastatin',
    chemicalName:
      '(E,3R,5S)-7-[4-(4-fluorophenyl)-2-[methyl(methylsulfonyl)amino]-6-propan-2-ylpyrimidin-5-yl]-3,5-dihydroxyhept-6-enoic acid',
    aliases: ['rosuva', 'rosuvas', 'crestor salt'],
    exampleBrands: ['Rosuvas', 'Rozavel', 'Crestor'],
    category: 'Cholesterol management (Statin)',
    route: 'Oral',
    defaultKey: 'rosuvastatin:10mg|tablet||',
    uses: [
      'Used alongside diet to lower LDL cholesterol and triglycerides and support cardiovascular risk reduction.',
    ],
    sideEffects: ['Headache', 'Muscle pain', 'Mild nausea or constipation'],
    warnings: [
      'Report unusual muscle pain or weakness to your doctor.',
      'Not recommended during pregnancy or breastfeeding.',
    ],
    interactions: [
      'Warfarin',
      'Antacids containing aluminium/magnesium',
      'Ciclosporin and certain antivirals',
    ],
    storage: 'Store below 30°C away from moisture.',
    prescriptionRequired: 'Prescription required (check pack label).',
  },
  pantoprazole: {
    displayName: 'Pantoprazole',
    genericName: 'Pantoprazole',
    chemicalName: '6-(difluoromethoxy)-2-[(3,4-dimethoxypyridin-2-yl)methylsulfinyl]-1H-benzimidazole',
    aliases: ['pantop', 'pan 40', 'ppi', 'proton pump inhibitor'],
    exampleBrands: ['Pan 40', 'Pantop', 'Pantocid'],
    category: 'Acid reflux · Stomach protection (PPI)',
    route: 'Oral',
    defaultKey: 'pantoprazole:40mg|tablet||',
    uses: [
      'Reduces stomach acid in conditions such as GERD (acid reflux), peptic ulcers, and gastroprotection when prescribed.',
    ],
    sideEffects: ['Headache', 'Mild nausea, bloating, or diarrhoea', 'Dizziness'],
    warnings: [
      'Swallow gastro-resistant/enteric-coated tablets whole; do not crush or chew.',
      'Prolonged unsupervised use may affect magnesium, vitamin B12, or bone health.',
    ],
    interactions: [
      'Medicines needing stomach acid for absorption (e.g., certain antifungals, iron, or antivirals).',
      'Methotrexate and warfarin.',
    ],
    storage: 'Store below 30°C in a dry place.',
    prescriptionRequired: 'Prescription status depends on strength and pack; verify pack label.',
  },
  'domperidone+pantoprazole': {
    displayName: 'Pantoprazole + Domperidone',
    genericName: 'Pantoprazole + Domperidone',
    chemicalName:
      'Pantoprazole sodium / 5-chloro-1-[1-[3-(2-oxo-3H-benzimidazol-1-yl)propyl]piperidin-4-yl]-3H-benzimidazol-2-one',
    aliases: ['pan d', 'pan-d', 'pantop d', 'pantocid d'],
    exampleBrands: ['Pan-D', 'Pantop-D SR', 'Pantocid-D'],
    category: 'Acid reflux · Nausea relief',
    route: 'Oral',
    defaultKey: 'domperidone:30mg+pantoprazole:40mg|capsule|extended|',
    uses: [
      'Combines an acid reducer with a prokinetic/anti-nausea agent for acid reflux accompanied by bloating or nausea when prescribed.',
    ],
    sideEffects: ['Dry mouth', 'Headache', 'Mild diarrhoea or stomach cramps'],
    warnings: [
      'Check SR/sustained-release vs plain formulation carefully.',
      'Domperidone should be used cautiously in patients with heart rhythm conditions.',
    ],
    interactions: [
      'Medicines that prolong the QT interval',
      'Strong CYP3A4 inhibitors (e.g., ketoconazole, erythromycin)',
    ],
    storage: 'Store below 25°C in a dry place away from light.',
    prescriptionRequired: 'Prescription required (check pack label).',
  },
  rabeprazole: {
    displayName: 'Rabeprazole',
    genericName: 'Rabeprazole',
    chemicalName: '2-[[4-(3-methoxypropoxy)-3-methylpyridin-2-yl]methylsulfinyl]-1H-benzimidazole',
    aliases: ['rabe', 'razo', 'rabium'],
    exampleBrands: ['Razo', 'Rabium', 'Happi'],
    category: 'Acid reflux · Stomach protection (PPI)',
    route: 'Oral',
    uses: ['Reduces stomach acid for acid reflux (GERD) and peptic ulcer management.'],
    sideEffects: ['Headache', 'Mild nausea or diarrhoea', 'Flatulence'],
    warnings: ['Swallow whole without chewing. Seek review for long-term acid symptoms.'],
    interactions: ['Medicines sensitive to gastric pH', 'Warfarin', 'Methotrexate'],
    storage: 'Store below 25–30°C in a dry place.',
    prescriptionRequired: 'Prescription status depends on label; verify pack.',
  },
  azithromycin: {
    displayName: 'Azithromycin',
    genericName: 'Azithromycin',
    chemicalName:
      '(2R,3S,4R,5R,8R,10R,11R,12S,13S,14R)-11-[(2S,3R,4S,6R)-4-(dimethylamino)-3-hydroxy-6-methyloxan-2-yl]oxy-2-ethyl-3,4,10-trihydroxy-13-[(2R,4R,5S,6S)-5-hydroxy-4-methoxy-4,6-dimethyloxan-2-yl]oxy-3,5,6,8,10,12,14-heptamethyl-1-oxa-6-azacyclopentadecan-15-one',
    aliases: ['azithro', 'azee', 'azithral', 'zithromax'],
    exampleBrands: ['Azithral', 'Azee', 'Zithromax'],
    category: 'Macrolide antibiotic',
    route: 'Oral',
    defaultKey: 'azithromycin:500mg|tablet||',
    uses: [
      'Prescription antibiotic for specific bacterial infections (e.g., respiratory, skin, or throat infections).',
      'Not effective for viral colds or flu.',
    ],
    sideEffects: ['Stomach upset or cramps', 'Diarrhoea', 'Nausea'],
    warnings: [
      'Take only when prescribed by a doctor — unnecessary use drives antibiotic resistance.',
      'Inform your doctor if you have heart rhythm problems or liver disease.',
    ],
    interactions: [
      'Antacids (separate dosing times)',
      'Warfarin',
      'Drugs affecting heart rhythm (QT prolongation)',
    ],
    storage: 'Store below 30°C in a dry place.',
    prescriptionRequired: 'Prescription required (antibiotic; check pack label).',
  },
  cetirizine: {
    displayName: 'Cetirizine',
    genericName: 'Cetirizine',
    chemicalName: '2-[2-[4-[(4-chlorophenyl)-phenylmethyl]piperazin-1-yl]ethoxy]acetic acid',
    aliases: ['cetrizine', 'okacet', 'alerid', 'cetzine'],
    exampleBrands: ['Okacet', 'Alerid', 'Cetzine'],
    category: 'Allergy relief (Antihistamine)',
    route: 'Oral',
    defaultKey: 'cetirizine:10mg|tablet||',
    uses: ['Relief of sneezing, runny nose, itchy eyes, and hives caused by allergies.'],
    sideEffects: ['Mild drowsiness (in some people)', 'Dry mouth', 'Fatigue'],
    warnings: [
      'Use caution when driving until you know how it affects you.',
      'Dose adjustment may be needed in kidney impairment.',
    ],
    interactions: ['Alcohol and other sedating medicines may increase drowsiness.'],
    storage: 'Store below 30°C in a dry place.',
    prescriptionRequired: 'Verify prescription status on the printed pack label.',
  },
  levocetirizine: {
    displayName: 'Levocetirizine',
    genericName: 'Levocetirizine',
    chemicalName: '2-[2-[4-[(R)-(4-chlorophenyl)-phenylmethyl]piperazin-1-yl]ethoxy]acetic acid',
    aliases: ['levocet', 'levocetrizine', 'xyzal', 'levocetirizine hcl'],
    exampleBrands: ['Xyzal', 'Levocet', 'Teczine'],
    category: 'Allergy relief (Antihistamine)',
    route: 'Oral',
    defaultKey: 'levocetirizine:5mg|tablet||',
    uses: ['Relief of allergic rhinitis symptoms (sneezing, itchy/watery eyes) and chronic hives.'],
    sideEffects: ['Drowsiness or fatigue', 'Dry mouth', 'Headache'],
    warnings: [
      'May impair alertness; avoid combining with alcohol.',
      'Ask a doctor if you have reduced kidney function.',
    ],
    interactions: ['Sedatives, CNS depressants, and alcohol.'],
    storage: 'Store below 30°C away from moisture.',
    prescriptionRequired: 'Verify prescription status on the printed pack label.',
  },
  'levocetirizine+montelukast': {
    displayName: 'Montelukast + Levocetirizine',
    genericName: 'Montelukast + Levocetirizine',
    chemicalName: 'Montelukast sodium / Levocetirizine dihydrochloride',
    aliases: ['montair lc', 'montek lc', 'montelukast lc', 'relikast lc'],
    exampleBrands: ['Montair LC', 'Montek LC', 'Telekast L'],
    category: 'Allergy · Airway relief combination',
    route: 'Oral',
    defaultKey: 'levocetirizine:5mg+montelukast:10mg|tablet||',
    uses: ['Management of allergic rhinitis symptoms and related airway inflammation when prescribed.'],
    sideEffects: ['Drowsiness', 'Headache', 'Dry mouth'],
    warnings: [
      'Report unusual mood changes, vivid dreams, or sleep disturbances (associated with montelukast).',
    ],
    interactions: ['Alcohol and sedating medicines', 'Enzyme inducers such as phenobarbital or rifampicin'],
    storage: 'Store below 25–30°C in original light-resistant blister.',
    prescriptionRequired: 'Prescription required (check pack label).',
  },
  amlodipine: {
    displayName: 'Amlodipine',
    genericName: 'Amlodipine',
    chemicalName:
      '3-O-ethyl 5-O-methyl 2-(2-aminoethoxymethyl)-4-(2-chlorophenyl)-6-methyl-1,4-dihydropyridine-3,5-dicarboxylate',
    aliases: ['amlo', 'amlokind', 'amlong', 'norvasc'],
    exampleBrands: ['Amlokind', 'Amlong', 'Stamlo'],
    category: 'Blood pressure (Calcium channel blocker)',
    route: 'Oral',
    defaultKey: 'amlodipine:5mg|tablet||',
    uses: ['Treatment of high blood pressure (hypertension) and certain types of chest pain (angina).'],
    sideEffects: ['Ankle or foot swelling (oedema)', 'Flushing or warmth', 'Dizziness or headache'],
    warnings: [
      'Do not stop suddenly without consulting your doctor.',
      'Note: Amlodipine and S-Amlodipine are NOT the same strength/product.',
    ],
    interactions: [
      'Strong CYP3A4 inhibitors',
      'Other blood pressure lowering medicines',
      'High-dose simvastatin',
    ],
    storage: 'Store below 30°C in a dry place protected from light.',
    prescriptionRequired: 'Prescription required (check pack label).',
  },
  telmisartan: {
    displayName: 'Telmisartan',
    genericName: 'Telmisartan',
    chemicalName:
      '2-[4-[[4-methyl-6-(1-methylbenzimidazol-2-yl)-2-propylbenzimidazol-1-yl]methyl]phenyl]benzoic acid',
    aliases: ['telma', 'telvas', 'telsar', 'arb'],
    exampleBrands: ['Telma', 'Telvas', 'Telsar'],
    category: 'Blood pressure (ARB)',
    route: 'Oral',
    defaultKey: 'telmisartan:40mg|tablet||',
    uses: ['Treatment of high blood pressure and cardiovascular risk reduction in eligible adults.'],
    sideEffects: ['Dizziness when standing up', 'Fatigue', 'Occasional rise in blood potassium'],
    warnings: [
      'Do NOT use during pregnancy.',
      'Regular monitoring of kidney function and potassium may be advised.',
    ],
    interactions: ['Potassium supplements or potassium-sparing diuretics', 'NSAID painkillers', 'Lithium'],
    storage: 'Store in the original blister strip (sensitive to moisture).',
    prescriptionRequired: 'Prescription required (check pack label).',
  },
  levothyroxine: {
    displayName: 'Levothyroxine',
    genericName: 'Levothyroxine',
    chemicalName: '(2S)-2-amino-3-[4-(4-hydroxy-3,5-diiodophenoxy)-3,5-diiodophenyl]propanoic acid',
    aliases: ['thyroxine', 'thyronorm', 'eltroxin', 't4'],
    exampleBrands: ['Thyronorm', 'Eltroxin', 'Thyrox'],
    category: 'Thyroid hormone replacement',
    route: 'Oral',
    defaultKey: 'levothyroxine:0.05mg|tablet||',
    uses: ['Replaces thyroid hormone in hypothyroidism (underactive thyroid).'],
    sideEffects: [
      'Usually few side effects at the right dose.',
      'Palpitations, sweating, or tremor if dose is too high.',
    ],
    warnings: [
      'Narrow therapeutic index medicine: small differences between brands can change lab levels. Do NOT switch brands without consulting your doctor.',
      'Usually taken on an empty stomach with plain water.',
    ],
    interactions: [
      'Calcium, iron supplements, and antacids (separate by at least 4 hours)',
      'Coffee and soy products may reduce absorption',
    ],
    storage: 'Store below 25°C in a tightly closed bottle/strip away from moisture and light.',
    prescriptionRequired: 'Prescription required (check pack label).',
  },
  aspirin: {
    displayName: 'Aspirin',
    genericName: 'Aspirin (Acetylsalicylic Acid)',
    chemicalName: '2-acetoxybenzoic acid',
    aliases: ['acetylsalicylic acid', 'ecosprin', 'disprin', 'asa'],
    exampleBrands: ['Ecosprin', 'Disprin'],
    category: 'Antiplatelet · Pain/Fever (dose-dependent)',
    route: 'Oral',
    defaultKey: 'aspirin:75mg|tablet||',
    uses: [
      'Low doses are prescribed for cardiovascular prevention (antiplatelet); higher doses are used for pain or fever.',
    ],
    sideEffects: ['Stomach irritation or heartburn', 'Increased bruising or bleeding risk'],
    warnings: [
      'Avoid in children/teens with viral illness (Reye syndrome risk).',
      'Tell your doctor before any dental or surgical procedure.',
    ],
    interactions: [
      'Other NSAIDs (ibuprofen, diclofenac)',
      'Blood thinners (warfarin, clopidogrel)',
      'Steroids',
    ],
    storage: 'Store below 25–30°C in a dry place.',
    prescriptionRequired:
      'Depends on strength and intended use; follow doctor advice for daily low-dose use.',
  },
  ibuprofen: {
    displayName: 'Ibuprofen',
    genericName: 'Ibuprofen',
    chemicalName: '2-[4-(2-methylpropyl)phenyl]propanoic acid',
    aliases: ['brufen', 'ibugesic', 'nsaid'],
    exampleBrands: ['Brufen', 'Ibugesic'],
    category: 'Pain · Inflammation · Fever (NSAID)',
    route: 'Oral',
    defaultKey: 'ibuprofen:400mg|tablet||',
    uses: ['Relief of mild to moderate pain, inflammation, swelling, and fever.'],
    sideEffects: ['Stomach upset or acidity', 'Nausea', 'Dizziness'],
    warnings: [
      'Take with food or milk to reduce stomach irritation.',
      'Use caution in kidney disease, stomach ulcers, heart disease, or pregnancy.',
    ],
    interactions: ['Blood thinners and aspirin', 'Blood pressure medicines (ACE/ARB/diuretics)', 'Lithium'],
    storage: 'Store below 30°C in a dry place.',
    prescriptionRequired: 'Verify pack label for prescription status and strength.',
  },
  diclofenac: {
    displayName: 'Diclofenac',
    genericName: 'Diclofenac',
    chemicalName: '2-[2-(2,6-dichloroanilino)phenyl]acetic acid',
    aliases: ['voveran', 'diclo', 'nsaid'],
    exampleBrands: ['Voveran', 'Dynapar'],
    category: 'Pain · Inflammation (NSAID)',
    route: 'Oral',
    uses: [
      'Relief of inflammatory pain such as joint pain, sprains, or musculoskeletal pain when prescribed.',
    ],
    sideEffects: ['Acidity or stomach discomfort', 'Nausea', 'Headache'],
    warnings: [
      'Diclofenac sodium and diclofenac potassium are different salts — verify the exact pack.',
      'Use the lowest effective dose for the shortest time advised by a doctor.',
    ],
    interactions: ['Blood thinners', 'Other NSAIDs', 'Blood pressure medicines'],
    storage: 'Store below 30°C away from moisture.',
    prescriptionRequired: 'Prescription required for most oral strengths in India (check pack label).',
  },
  'aceclofenac+paracetamol': {
    displayName: 'Aceclofenac + Paracetamol',
    genericName: 'Aceclofenac + Paracetamol',
    chemicalName:
      '2-[2-[2-[(2,6-dichlorophenyl)amino]phenyl]acetyl]oxyacetic acid / N-(4-hydroxyphenyl)acetamide',
    aliases: ['zerodol p', 'hifenac p', 'aceclo para'],
    exampleBrands: ['Zerodol-P', 'Hifenac-P', 'Aldigesic-P'],
    category: 'Pain · Inflammation combination',
    route: 'Oral',
    defaultKey: 'aceclofenac:100mg+paracetamol:325mg|tablet||',
    uses: [
      'Short-term relief of pain, swelling, and stiffness in conditions like arthritis, dental, or back pain when prescribed.',
    ],
    sideEffects: ['Stomach upset or acidity', 'Nausea', 'Dizziness'],
    warnings: [
      'Contains paracetamol — avoid taking extra paracetamol products alongside.',
      'Contains an NSAID — take after food and consult a doctor if you have ulcers, kidney, heart, or liver issues.',
    ],
    interactions: ['Other NSAIDs or paracetamol products', 'Blood thinners', 'Blood pressure medicines'],
    storage: 'Store below 30°C in a dry place.',
    prescriptionRequired: 'Prescription required (check pack label).',
  },
  ondansetron: {
    displayName: 'Ondansetron',
    genericName: 'Ondansetron',
    chemicalName: '9-methyl-3-[(2-methylimidazol-1-yl)methyl]-2,3-dihydro-1H-carbazol-4-one',
    aliases: ['emeset', 'ondem', 'vomikind', 'zofran'],
    exampleBrands: ['Emeset', 'Ondem', 'Vomikind'],
    category: 'Nausea · Vomiting relief',
    route: 'Oral',
    defaultKey: 'ondansetron:4mg|tablet||',
    uses: ['Prevention and treatment of nausea and vomiting as prescribed.'],
    sideEffects: ['Headache', 'Constipation', 'Flushing'],
    warnings: ['Use caution in patients with heart rhythm issues (QT prolongation).'],
    interactions: ['Other medicines that prolong the QT interval', 'Serotonergic drugs'],
    storage: 'Store below 30°C protected from light.',
    prescriptionRequired: 'Prescription required (check pack label).',
  },
  cholecalciferol: {
    displayName: 'Cholecalciferol (Vitamin D3)',
    genericName: 'Cholecalciferol',
    chemicalName: '(3S,5Z,7E)-9,10-secocholesta-5,7,10(19)-trien-3-ol',
    aliases: ['vitamin d3', 'vit d3', 'd3', 'uprise d3', 'calcirol'],
    exampleBrands: ['Uprise-D3', 'Calcirol', 'D-Rise'],
    category: 'Vitamin D supplement',
    route: 'Oral',
    uses: ['Prevention and treatment of vitamin D deficiency and support of bone health.'],
    sideEffects: [
      'Generally well tolerated at recommended doses.',
      'Excessive doses can cause high calcium levels (nausea, thirst, weakness).',
    ],
    warnings: [
      'High-dose weekly/monthly packs (e.g., 60,000 IU) are NOT meant to be taken daily unless specifically directed by a doctor.',
    ],
    interactions: ['Thiazide diuretics', 'Certain anti-seizure medicines or steroids'],
    storage: 'Store below 25°C away from heat and direct light.',
    prescriptionRequired: 'Varies by strength (high-dose 60,000 IU should follow medical advice).',
  },
  'ascorbic acid': {
    displayName: 'Ascorbic Acid (Vitamin C)',
    genericName: 'Ascorbic Acid',
    chemicalName: '(5R)-5-[(1S)-1,2-dihydroxyethyl]-3,4-dihydroxyfuran-2(5H)-one',
    aliases: ['vitamin c', 'vit c', 'limcee', 'celin'],
    exampleBrands: ['Limcee', 'Celin'],
    category: 'Vitamin C supplement',
    route: 'Oral',
    uses: ['Prevention and treatment of vitamin C deficiency.'],
    sideEffects: ['Mild stomach upset or diarrhoea at very high doses.'],
    warnings: ['Ask a doctor before taking high doses if you have a history of kidney stones.'],
    interactions: ['May affect certain lab tests and iron absorption (enhances absorption).'],
    storage: 'Store below 25°C in a dry, light-protected container.',
    prescriptionRequired: 'Verify pack label for strength and classification.',
  },
  metoprolol: {
    displayName: 'Metoprolol',
    genericName: 'Metoprolol',
    chemicalName: '1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol',
    aliases: ['betaloc', 'metolar', 'metpure'],
    exampleBrands: ['Betaloc', 'Metolar', 'Metpure-XL'],
    category: 'Heart rate · Blood pressure (Beta-blocker)',
    route: 'Oral',
    uses: [
      'Treatment of high blood pressure, angina, heart rate control, or heart failure (formulation-specific).',
    ],
    sideEffects: ['Tiredness', 'Slow heart rate', 'Cold hands or feet', 'Dizziness'],
    warnings: [
      'Do NOT merge succinate (ER/XL) and tartrate (plain) salts — they behave differently.',
      'Do not stop taking abruptly without doctor supervision.',
    ],
    interactions: [
      'Other heart-rate lowering medicines (verapamil, diltiazem)',
      'Insulin/diabetes medicines (may mask low blood sugar signs)',
    ],
    storage: 'Store below 30°C in a dry place.',
    prescriptionRequired: 'Prescription required (check pack label).',
  },
  clopidogrel: {
    displayName: 'Clopidogrel',
    genericName: 'Clopidogrel',
    chemicalName: 'methyl (2S)-2-(2-chlorophenyl)-2-(6,7-dihydro-4H-thieno[3,2-c]pyridin-5-yl)acetate',
    aliases: ['plavix', 'clopilet', 'deplatt', 'antiplatelet'],
    exampleBrands: ['Clopilet', 'Deplatt', 'Plavix'],
    category: 'Blood thinner (Antiplatelet)',
    route: 'Oral',
    defaultKey: 'clopidogrel:75mg|tablet||',
    uses: [
      'Helps prevent blood clots in patients with heart disease, recent stents, or stroke risk when prescribed.',
    ],
    sideEffects: ['Easier bruising', 'Minor bleeding (e.g., gums, nose)', 'Indigestion'],
    warnings: [
      'Do NOT stop without consulting your cardiologist/doctor.',
      'Seek urgent care for severe or unusual bleeding.',
    ],
    interactions: [
      'Omeprazole/esomeprazole (can reduce clopidogrel activation — discuss PPI choice with doctor)',
      'NSAIDs and anticoagulants',
    ],
    storage: 'Store below 30°C in a dry place.',
    prescriptionRequired: 'Prescription required (check pack label).',
  },
  'calcium+cholecalciferol': {
    displayName: 'Calcium + Vitamin D3',
    genericName: 'Calcium + Cholecalciferol',
    chemicalName: 'Calcium carbonate/citrate / Cholecalciferol',
    aliases: ['shelcal', 'cipcal', 'cal d3', 'calcium d3'],
    exampleBrands: ['Shelcal 500', 'Cipcal 500'],
    category: 'Bone health supplement',
    route: 'Oral',
    uses: ['Supports dietary calcium and vitamin D intake for bone health.'],
    sideEffects: ['Constipation', 'Gas or bloating'],
    warnings: [
      'Take separately from levothyroxine, iron, and certain antibiotics (space doses by 2–4 hours).',
    ],
    interactions: ['Levothyroxine', 'Tetracycline/fluoroquinolone antibiotics', 'Iron supplements'],
    storage: 'Store below 30°C in a dry place.',
    prescriptionRequired: 'Verify pack label and dosage with a pharmacist or doctor.',
  },
  drotaverine: {
    displayName: 'Drotaverine',
    genericName: 'Drotaverine',
    chemicalName: '1-[(3,4-diethoxyphenyl)methylidene]-6,7-diethoxy-3,4-dihydro-2H-isoquinoline',
    aliases: ['drotin', 'antispasmodic'],
    exampleBrands: ['Drotin'],
    category: 'Smooth-muscle antispasmodic',
    route: 'Oral',
    uses: ['Relief of smooth-muscle cramps/spasms (e.g., abdominal or menstrual cramps) when advised.'],
    sideEffects: ['Dizziness', 'Headache', 'Nausea'],
    warnings: ['Use caution in low blood pressure or severe liver/kidney/heart impairment.'],
    interactions: ['May reduce the effect of levodopa.'],
    storage: 'Store below 30°C away from light.',
    prescriptionRequired: 'Verify pack label (commonly prescription-only).',
  },
  furosemide: {
    displayName: 'Furosemide',
    genericName: 'Furosemide',
    chemicalName: '4-chloro-2-(furan-2-ylmethylamino)-5-sulfamoylbenzoic acid',
    aliases: ['frusemide', 'lasix', 'water pill', 'diuretic'],
    exampleBrands: ['Lasix'],
    category: 'Loop diuretic (Fluid removal)',
    route: 'Oral',
    uses: [
      'Helps remove excess fluid (oedema) and manage certain blood pressure conditions when prescribed.',
    ],
    sideEffects: ['Increased urination', 'Dizziness', 'Electrolyte changes (e.g., low potassium)'],
    warnings: ['Avoid dehydration; monitor electrolytes and kidney function as advised by your doctor.'],
    interactions: [
      'Lithium',
      'Aminoglycoside antibiotics',
      'Digoxin (low potassium increases toxicity risk)',
    ],
    storage: 'Store below 30°C protected from light.',
    prescriptionRequired: 'Prescription required (check pack label).',
  },
  ciprofloxacin: {
    displayName: 'Ciprofloxacin',
    genericName: 'Ciprofloxacin',
    chemicalName: '1-cyclopropyl-6-fluoro-4-oxo-7-piperazin-1-ylquinoline-3-carboxylic acid',
    aliases: ['cipro', 'ciplox', 'cifran'],
    exampleBrands: ['Ciplox', 'Cifran'],
    category: 'Fluoroquinolone antibiotic',
    route: 'Oral',
    defaultKey: 'ciprofloxacin:500mg|tablet||',
    uses: ['Prescription antibiotic for specific bacterial infections. Not for viral illnesses.'],
    sideEffects: ['Nausea', 'Diarrhoea', 'Headache or dizziness'],
    warnings: [
      'Stop and consult a doctor promptly if you develop tendon pain/swelling or numbness/tingling.',
      'Avoid dairy/calcium/antacids at the exact same time as the dose.',
    ],
    interactions: ['Calcium, iron, magnesium/aluminium antacids', 'Warfarin', 'Theophylline'],
    storage: 'Store below 30°C in a dry place.',
    prescriptionRequired: 'Prescription required (Schedule H1 antibiotic in India; check pack label).',
  },
  escitalopram: {
    displayName: 'Escitalopram',
    genericName: 'Escitalopram',
    chemicalName: '(1S)-1-[3-(dimethylamino)propyl]-1-(4-fluorophenyl)-3H-2-benzofuran-5-carbonitrile',
    aliases: ['nexito', 'cipralex', 'ssri'],
    exampleBrands: ['Nexito', 'Cipralex', 'Stalopam'],
    category: 'Mood · Anxiety management (SSRI)',
    route: 'Oral',
    uses: ['Management of depression and certain anxiety disorders under medical supervision.'],
    sideEffects: ['Nausea', 'Sleep changes', 'Headache', 'Dry mouth'],
    warnings: [
      'Do NOT stop abruptly — taper only with your doctor.',
      'Seek immediate help for worsening mood or unusual agitation.',
    ],
    interactions: [
      'MAOIs, linezolid, tramadol (serotonin syndrome risk)',
      'NSAIDs/anticoagulants (bleeding risk)',
      'Drugs affecting QT interval',
    ],
    storage: 'Store below 30°C in a dry place.',
    prescriptionRequired: 'Prescription required (check pack label).',
  },
  sertraline: {
    displayName: 'Sertraline',
    genericName: 'Sertraline',
    chemicalName: '(1S,4S)-4-(3,4-dichlorophenyl)-N-methyl-1,2,3,4-tetrahydronaphthalen-1-amine',
    aliases: ['zoloft', 'daxid', 'serta', 'ssri'],
    exampleBrands: ['Daxid', 'Serta', 'Zoloft'],
    category: 'Mood · Anxiety management (SSRI)',
    route: 'Oral',
    uses: ['Management of depression, OCD, and certain anxiety disorders under medical supervision.'],
    sideEffects: ['Nausea', 'Mild sleepiness or insomnia', 'Dry mouth'],
    warnings: ['Never discontinue suddenly without guidance from your prescriber.'],
    interactions: ['MAOIs and serotonergic medicines', 'Warfarin and NSAIDs'],
    storage: 'Store below 30°C in a dry place.',
    prescriptionRequired: 'Prescription required (check pack label).',
  },
  losartan: {
    displayName: 'Losartan',
    genericName: 'Losartan',
    chemicalName: '[2-butyl-5-chloro-3-[[4-[2-(2H-tetrazol-5-yl)phenyl]phenyl]methyl]imidazol-4-yl]methanol',
    aliases: ['losar', 'repace', 'arb'],
    exampleBrands: ['Losar', 'Repace'],
    category: 'Blood pressure (ARB)',
    route: 'Oral',
    uses: ['Treatment of high blood pressure and kidney protection in selected diabetes patients.'],
    sideEffects: ['Dizziness', 'Fatigue', 'Raised blood potassium'],
    warnings: ['Do NOT use during pregnancy.', 'Monitor kidney function and potassium periodically.'],
    interactions: ['Potassium supplements', 'NSAIDs', 'Lithium'],
    storage: 'Store below 30°C away from moisture.',
    prescriptionRequired: 'Prescription required (check pack label).',
  },
  fexofenadine: {
    displayName: 'Fexofenadine',
    genericName: 'Fexofenadine',
    chemicalName:
      '2-[4-[1-hydroxy-4-[4-(hydroxydiphenylmethyl)piperidin-1-yl]butyl]phenyl]-2-methylpropanoic acid',
    aliases: ['allegra', 'fexo', 'non-drowsy allergy'],
    exampleBrands: ['Allegra'],
    category: 'Allergy relief (Non-sedating antihistamine)',
    route: 'Oral',
    uses: ['Relief of sneezing, runny nose, itchy eyes, and hives with minimal drowsiness.'],
    sideEffects: ['Mild headache', 'Occasional nausea or drowsiness'],
    warnings: ['Avoid taking with fruit juices (orange, apple, grapefruit) — they reduce absorption.'],
    interactions: ['Aluminium/magnesium antacids (separate by 2 hours)'],
    storage: 'Store below 25–30°C in a dry place.',
    prescriptionRequired: 'Verify prescription status on the printed pack label.',
  },
};

// Build sorted salt key from a cmpKey like "clavulanic acid:125mg+amoxicillin:500mg|tablet||"
const saltKeyOf = (cmpKey) => {
  if (!cmpKey) return '';
  return cmpKey
    .split('|')[0]
    .split('+')
    .map((p) => p.split(':')[0].trim())
    .filter(Boolean)
    .sort()
    .join('+');
};

// Exact lookup by cmpKey or single/multi-salt key.
const getKnowledge = (cmpKey) => {
  const sk = saltKeyOf(cmpKey);
  if (sk && KNOWLEDGE[sk]) return { ...KNOWLEDGE[sk], saltKey: sk, sourceNote: SOURCE_NOTE };
  return null;
};

// Search curated knowledge entries by brand, generic, chemical name, alias, or use.
const searchKnowledge = (query) => {
  const q = String(query || '')
    .toLowerCase()
    .trim();
  if (q.length < 2) return [];
  const tokens = q.split(/\s+/).filter(Boolean);
  const results = [];
  for (const [saltKey, entry] of Object.entries(KNOWLEDGE)) {
    const fields = [
      { via: 'generic name', text: entry.genericName },
      { via: 'chemical name', text: entry.chemicalName },
      ...entry.exampleBrands.map((b) => ({ via: 'brand', text: b })),
      ...entry.aliases.map((a) => ({ via: 'alias', text: a })),
      { via: 'category', text: entry.category },
    ];
    let best = null;
    for (const f of fields) {
      const fl = String(f.text || '').toLowerCase();
      if (!fl) continue;
      if (fl === q) {
        best = { via: f.via, value: f.text, score: 100 };
        break;
      }
      if (fl.startsWith(q)) {
        best = !best || best.score < 85 ? { via: f.via, value: f.text, score: 85 } : best;
      } else if (fl.includes(q)) {
        best = !best || best.score < 70 ? { via: f.via, value: f.text, score: 70 } : best;
      } else if (tokens.length > 1 && tokens.every((t) => fl.includes(t))) {
        best = !best || best.score < 60 ? { via: f.via, value: f.text, score: 60 } : best;
      }
    }
    if (best)
      results.push({ saltKey, entry, matchedVia: best.via, matchedValue: best.value, score: best.score });
  }
  return results.sort((a, b) => b.score - a.score);
};

// Baseline transparent regulatory placeholders (India CDSCO prioritized, never a simple FDA Yes/No).
const baselineRegulatoryRecords = ({ genericName, manufacturer = null }) => [
  {
    regulator: 'CDSCO',
    jurisdiction: 'India',
    status: 'Approval information unavailable',
    approvalDate: null,
    approvalReference: null,
    manufacturer: manufacturer || null,
    marketer: null,
    sourceName: OFFICIAL_PORTALS.cdscoDrugs.name,
    sourceUrl: OFFICIAL_PORTALS.cdscoDrugs.url,
    verificationStatus: 'not_found',
    notes:
      'No verified CDSCO record is loaded locally for this entry. Absence from published central new-drug lists does NOT prove a medicine is unapproved — many products are licensed via state authorities or under older approvals.',
    verifiedAt: null,
  },
  {
    regulator: 'FDA',
    jurisdiction: 'USA',
    status: 'Not recorded in local catalog',
    approvalDate: null,
    approvalReference: null,
    manufacturer: null,
    marketer: null,
    sourceName: OFFICIAL_PORTALS.usFda.name,
    sourceUrl: OFFICIAL_PORTALS.usFda.url,
    verificationStatus: 'not_found',
    notes: `US FDA applies to the United States market only. For India, verify ${genericName || 'this medicine'} against CDSCO records first.`,
    verifiedAt: null,
  },
];

// Featured illustrative discovery cards shown before the user searches.
const FEATURED_EXAMPLES = [
  'paracetamol:650mg|tablet||',
  'amoxicillin:500mg+clavulanic acid:125mg|tablet||',
  'metformin:500mg|tablet||',
  'levothyroxine:0.05mg|tablet||',
];

const allKnowledgeCount = () => Object.keys(KNOWLEDGE).length;

const allVocabTerms = () => {
  const out = new Set();
  for (const e of Object.values(KNOWLEDGE)) {
    [e.genericName, ...e.aliases, ...e.exampleBrands].forEach((s) => {
      String(s || '')
        .toLowerCase()
        .split(/[^a-z]+/)
        .filter((w) => w.length >= 4)
        .forEach((w) => out.add(w));
    });
  }
  return [...out];
};

module.exports = {
  OFFICIAL_PORTALS,
  KNOWLEDGE,
  SOURCE_NOTE,
  FEATURED_EXAMPLES,
  saltKeyOf,
  getKnowledge,
  searchKnowledge,
  baselineRegulatoryRecords,
  allKnowledgeCount,
  allVocabTerms,
};
