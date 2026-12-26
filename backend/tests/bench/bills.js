// Synthetic bills with known answers. Each item: [name, quantity, unit price, line total, category].
const T = 'Grand Total';
module.exports = [
  { id: 'columns', text: `Sunrise Hospital\nBill No: A1\nBill Date: 12/03/2026\nSr Description Qty Rate Amount\n1 Complete Blood Count 1 400.00 400.00\n2 Paracetamol 650mg Tablet 10 2.00 20.00\n3 IV Cannula 20G 2 150.00 300.00\n${T}: 720.00`, total: 720,
    items: [['Complete Blood Count', 1, 400, 400, 'diagnostic'], ['Paracetamol 650mg Tablet', 10, 2, 20, 'medicine'], ['IV Cannula 20G', 2, 150, 300, 'consumable']] },
  { id: 'dated_rows', text: `City Care Hospital\n01/03/2026 Room Rent Semi Private 2 3,500.00 7,000.00\n02/03/2026 Doctor Visit Charges 2 800.00 1,600.00\n02-03-2026 X-Ray Chest PA View 1 450.00 450.00\nTotal Amount 9,050.00`, total: 9050,
    items: [['Room Rent Semi Private', 2, 3500, 7000, 'room_charge'], ['Doctor Visit Charges', 2, 800, 1600, 'consultation'], ['X-Ray Chest PA View', 1, 450, 450, 'diagnostic']] },
  { id: 'discount_tax', text: `Apex Clinic\nUltrasound Abdomen 1 1200 1200\nSurgical Gloves 4 50 200\nSubtotal 1400\nDiscount 100\nCGST 2.5% 5.00\nSGST 2.5% 5.00\nNet Payable: Rs. 1310.00\nAdvance Paid 1000.00\nBalance Due 310.00`, total: 1310,
    items: [['Ultrasound Abdomen', 1, 1200, 1200, 'diagnostic'], ['Surgical Gloves', 4, 50, 200, 'consumable']] },
  { id: 'pharmacy', text: `Medico Pharmacy Hospital Block\nProduct Batch Expiry Qty MRP Amount\nDolo 650 Tablet AB1234 08/27 15 2.10 31.50\nPan 40 Tablet K99 11/2027 10 11.00 110.00\nInj Ceftriaxone 1g Vial CF77 01/28 3 60.00 180.00\nTotal 321.50`, total: 321.5,
    items: [['Dolo 650 Tablet', 15, 2.1, 31.5, 'medicine'], ['Pan 40 Tablet', 10, 11, 110, 'medicine'], ['Inj Ceftriaxone 1g Vial', 3, 60, 180, 'medicine']] },
  { id: 'symbols', text: `Lotus Multispeciality Hospital\nECG ₹300.00\nCT Scan Head Plain 1 x 2,500.00 = 2,500.00\nLaparoscopic Appendectomy 1 Rs.38,000.00 Rs.38,000.00\nNursing Charges 3 500/- 1500/-\nGrand Total ₹42,300.00`, total: 42300,
    items: [['ECG', null, null, 300, 'diagnostic'], ['CT Scan Head Plain', 1, 2500, 2500, 'diagnostic'], ['Laparoscopic Appendectomy', 1, 38000, 38000, 'procedure'], ['Nursing Charges', 3, 500, 1500, 'room_charge']] },
  { id: 'noise', text: `Green Valley Hospital\nAddress: 12 MG Road Pune 411001\nPhone 020 2612 3456\nAge 45 Sex M\nUHID 882231\nIP No 4471\nLiver Function Test 1 700 700\nTotal 700\nReceived with thanks 700`, total: 700,
    items: [['Liver Function Test', 1, 700, 700, 'diagnostic']] },
];
