import type { VisualNotePage } from "../types/study.ts";

export const VISUAL_NOTES_PART_4: Record<number, VisualNotePage> = {
  13: {
    moduleId: 13,
    tagline: "==อนุกรม 6 สเต็ป== · ==เงื่อนไขสัญลักษณ์== · ==p→q ≡ ~q→~p== · ==ลดซ้อน ≠ บวกตรง==",
    metaRightTop: "TIER S · วิชาใหม่ 25 ธ.ค. 69 (ข้อ 12)",
    metaRightBottom: "อ่าน ==55 นาที== · ตัวตัดเชือก ==660 คน==",
    diagramTitle: "4 เสาหลักคิดวิเคราะห์ (ฉบับภาค ก. ก.พ. ปราบ 660 คน)",
    diagramCards: [
      {
        badge: "① อนุกรม & สูตรคำนวณไว",
        subtitle: "ไล่ 6 สเต็ป: แฉก·เว้น·สะสม·กำลัง·คูณ·เศษ",
        bullets: [
          "ลดราคาซ้อน ==20% + 10%== → จ่าย ==0.8×0.9 = 0.72== = ==ลดจริง 28%== (ไม่ใช่ 30%!)",
          "แรงงานผกผัน: ==คน₁ × วัน₁ = คน₂ × วัน₂== · ทำงานร่วม: ==(A×B)/(A+B)==",
          "ความเร็วเฉลี่ยไป–กลับเท่ากัน: ==2v₁v₂ / (v₁+v₂)== · ทวนน้ำ ==เรือ−น้ำ==",
          "เสาไฟแนวตรง: ==(ระยะ÷ช่อง)+1== · หัว–ขา 4 ขา = ==(ขา − 2×หัว) ÷ 2==",
        ],
      },
      {
        badge: "② ตารางข้อมูล & สถิติ",
        subtitle: "ฐานเก่า · จุดร้อยละ · ค่ากลาง",
        bullets: [
          "อัตราเปลี่ยนแปลง = ==((ใหม่ − เก่า) ÷ เก่า) × 100== (ตัวส่วน==ค่าเก่า==เสมอ!)",
          "==60% → 75%== = เพิ่ม ==15 จุดร้อยละ== แต่เพิ่มขึ้น ==25%== (15/60×100)",
          "==20 → 60== = 'เป็น ==3 เท่า==' แต่ 'เพิ่มขึ้น ==2 เท่า=='",
          "==Mean== (อ่อนไหวค่าโดด) · ==Median== (เรียงแล้วตัวกลาง) · ==Mode== (ซ้ำสุด)",
        ],
      },
      {
        badge: "③ เงื่อนไขสัญลักษณ์ & ตรรกศาสตร์",
        subtitle: "Boolean Logic สาย ICT เก็บเต็ม!",
        bullets: [
          "แปลงปฏิเสธก่อนเสมอ: ==≱ → <== · ==≰ → >== · ==≠ → < หรือ >==",
          "ลำดับพลังทิศเดียวกัน: ==> ชนะ ≥ ชนะ === · ชนกันสวนทาง = ==ไม่แน่ชัด==",
          "==A ≥ B== แล้วถาม ==A > B== → ตอบ =='ไม่แน่ชัด'== (ห้ามตอบจริง/เท็จ!)",
          "สมมูลทองคำ: ==p → q ≡ ~q → ~p== (รู้แค่ q หรือ ~p ==สรุปไม่ได้!==)",
        ],
      },
      {
        badge: "④ เชิงภาษา & เงื่อนไขภาษา",
        subtitle: "จับใจความ · ล็อก Anchor · ดี/ร้าย",
        bullets: [
          "อ่านจับใจความ: ==ตอบตามบทความ 100%== · ระวังคำสุดโต่ง (`ทั้งหมด/เท่านั้น`)",
          "เงื่อนไขภาษา: ==ล็อกข้อมูลตายตัว (Anchor)== ลงตารางก่อน แล้วกา × ช่องห้าม",
          "เรียงประโยค: ==เปิดไม่มีคำเชื่อม== → จับคู่สรรพนาม → ปิด `ดังนั้น/จึงควร`",
          "ภาษาไทยราชการ: =='ถูก' = เรื่องร้าย== · =='ได้รับ' = เรื่องดี== (ตัดคำฟุ่มเฟือย `ทำการ`)",
        ],
      },
    ],
    graphTitle: "บันไดกับดักคำนวณไว (จำผลลัพธ์จริง vs ค่าหลอก!)",
    graphKind: "bar",
    graphXAxisLabel: "โจทย์กับดักยอดฮิต",
    graphYAxisLabel: "ค่าจริงที่ถูกต้อง",
    graphPoints: [
      { label: "ลด 20%+10%", sublabel: "ไม่ใช่ 30%", value: 28, displayValue: "ลด 28%" },
      { label: "ไป60 กลับ40", sublabel: "ไม่ใช่ 50", value: 48, displayValue: "48 km/h" },
      { label: "60%→75%", sublabel: "ไม่ใช่ 15%", value: 25, displayValue: "+25%" },
      { label: "20→60", sublabel: "เป็น 3 เท่า", value: 2, displayValue: "เพิ่ม 2 เท่า" },
    ],
    exampleTitle: "แปลงร่างโหมด Dev: คิดวิเคราะห์ = ตรรกะโค้ดในห้องสอบ P305",
    exampleBullets: [
      "เงื่อนไขสัญลักษณ์ `≱` = `!(a >= b)` = `a < b` · เครื่องหมายสวนทาง = ==Indeterminate (ไม่แน่ชัด)==",
      "ตรรกศาสตร์ `if (p) q;` ⇒ รู้ `!q` สรุป `!p` ได้ แต่รู้ `q` หรือ `!p` ==ห้ามสรุปย้อนกลับ!==",
      "อุปมาอุปไมย: ==ล็อกทิศซ้าย→ขวา== เสมอ เช่น `หมอ : รพ.` ≠ `โรงเรียน : ครู`",
    ],
    trapOneLiner:
      "==ลดซ้อน 20%+10% = ลด 28%== · ==A ≥ B ถาม A > B = ไม่แน่ชัด== · ==P→Q ห้ามสรุป Q→P== · ==ถูก = เรื่องร้าย / ได้รับ = เรื่องดี==",
  },

  14: {
    moduleId: 14,
    tagline: "==SVA ตัวหลอก== · ==Although vs Despite== · ==If-Clause 4 แบบ== · ==Reading Scan==",
    metaRightTop: "TIER S · วิชาใหม่ 25 ธ.ค. 69 (ข้อ 13)",
    metaRightBottom: "อ่าน ==55 นาที== · ตัวตัดเชือก ==660 คน==",
    diagramTitle: "4 เสาหลักภาษาอังกฤษ (สูตรตอบใน 10 วิ)",
    diagramCards: [
      {
        badge: "① ศัพท์ราชการ & ศัพท์ พม.",
        subtitle: "จำพร้อมประโยค · High-Yield & คู่สับสน",
        bullets: [
          "5 ศัพท์ฐานเจอบ่อย: ==contribute (to)== (มีส่วนร่วม) · ==improve== (ปรับปรุง) · ==require== (บังคับ/ต้องการ) · ==although== (แม้ว่า) · ==however== (อย่างไรก็ตาม)",
          "ราชการ: ==implement== (ปฏิบัติ) · ==allocate== (จัดสรร) · ==eligible== (มีสิทธิ) · ==comply with== (ปฏิบัติตาม) · ==mandatory== (บังคับ)",
          "พม./สังคม: ==vulnerable== (เปราะบาง) · ==empowerment== (เสริมพลัง) · ==rehabilitation== (ฟื้นฟู) · ==accessibility== (เข้าถึง) · ==subsidy== (อุดหนุน)",
          "Phrasal & คู่สับสน: ==carry out== (ทำ) · ==put off== (เลื่อน) · ==affect(V)/effect(N)== · ==fewer(นับได้)/less(นับไม่ได้)==",
        ],
      },
      {
        badge: "② ประธาน–กริยา · was/were · Tenses",
        subtitle: "เอกพจน์เติม s · พหูพจน์ไม่เติม s · คำใบ้เวลา",
        bullets: [
          "==was== (1 คน: I/He/She/It) ↔ ==were== (หลายคน: You/We/They/people/children) · ปัจจุบันทำประจำ = ==V.1 (-s)==",
          "==yesterday/ago/last== → `V.2` (`didn't + V.1`) · ==since/for/so far== → `has/have + V.3` · ==by the time+V.2== → `had + V.3`",
          "==along with / as well as== → ยึด==ตัวหน้าสุด== · ==Neither..nor== → ยึด==ตัวใกล้== · ==The number of== (เอกพจน์) ≠ ==A number of== (พหูพจน์)",
          "==information / equipment / advice / news== → นับไม่ได้ + ==V.เอกพจน์== (ห้ามเติม s!) · Passive = ==be + V.3==",
        ],
      },
      {
        badge: "③ Modal Verbs · Articles · If-Clause",
        subtitle: "หลัง Modal ใช้ V.inf · a/an ดูที่เสียง · S+V vs N",
        bullets: [
          "==Modal (`can/could/would/should/must`)== + ==V.inf ร่างเดิม 100%== (ห้ามเติม `-s/-ed/-ing` และห้ามมี `to`!)",
          "==Articles==: `a/an` ดูที่==เสียงออกเสียง== (==an hour / an honest== · ==a university / a useful==) · `the` ชี้เฉพาะ · ห้าม `an advice`!",
          "==Although / Because / While== + ==S + V== ↔ ==Despite / Because of / During== + ==N / V-ing== (ห้าม `Despite of`!)",
          "If-Clause: ==0== (V.1, V.1) · ==1== (V.1, will) · ==2== (V.2/were, would) · ==3== (had V.3, would have V.3) · ละ if: ==Should/Were/Had==",
        ],
      },
      {
        badge: "④ Reading Comprehension (2 นาที)",
        subtitle: "ห้ามแปลทุกคำ! อ่านคำถามก่อน → Scan",
        bullets: [
          "==Main Idea / Purpose==: ประโยคแรก + ท้าย + ชื่อเรื่อง (ตัดช้อยส์แคบเกิน/สุดโต่ง)",
          "==Specific Detail / NOT==: Scan ตัวเลข/ชื่อเฉพาะ → ระวัง Paraphrase และคำสุดโต่ง (`only/always/never`)",
          "==Vocab in Context==: ดูตัวเชื่อม (`although/however`) แล้ว==ลองเสียบคำในช้อยส์แทนที่จริง==ในประโยค",
          "==Reference (it/they)==: ย้อนประโยคก่อนหน้า + เช็กเอกพจน์/พหูพจน์",
        ],
      },
    ],
    secondaryDiagramTitle: "คลังศัพท์หากิน 60 คำ (กด 'ซ่อนคำสำคัญ' ฝึกทายคำแปลไทยวันละ 15 คำ!)",
    secondaryDiagramCards: [
      {
        badge: "① ศัพท์ราชการ 20 คำ",
        subtitle: "เจอซ้ำทุกสนาม ก.พ. & พนง.ราชการ",
        bullets: [
          "implement ==นำไปปฏิบัติ== · allocate ==จัดสรร== · eligible ==มีสิทธิ== · mandatory ==บังคับ== · comply with ==ปฏิบัติตาม==",
          "submit ==ยื่นส่ง== · deadline ==เส้นตาย== · transparent ==โปร่งใส== · accountability ==ตรวจสอบได้== · criteria ==เกณฑ์==",
          "amend ==แก้กฎหมาย== · suspend ==ระงับ== · prohibit ==ห้าม== · exempt ==ยกเว้น== · evaluate ==ประเมิน==",
          "postpone ==เลื่อน== · confidential ==ความลับ== · verify ==ตรวจสอบยืนยัน== · notify ==แจ้งทางการ== · disqualify ==ตัดสิทธิ==",
        ],
      },
      {
        badge: "② ศัพท์ พม. & สังคม 16 คำ",
        subtitle: "ศัพท์เฉพาะตำแหน่งนักพัฒนาสังคม",
        bullets: [
          "vulnerable ==เปราะบาง== · underprivileged ==ด้อยโอกาส== · empowerment ==เสริมพลัง== · welfare ==สวัสดิการ==",
          "rehabilitation ==ฟื้นฟู== · accessibility ==การเข้าถึง== · discrimination ==เลือกปฏิบัติ== · subsidy/stipend ==เงินอุดหนุน/เบี้ยเลี้ยง==",
          "beneficiary ==ผู้รับสิทธิ== · caregiver ==ผู้บริบาล== · stakeholder ==ผู้มีส่วนได้เสีย== · sustainable ==ยั่งยืน==",
          "domestic violence ==ความรุนแรงครอบครัว== · human trafficking ==ค้ามนุษย์== · bedridden ==ติดเตียง== · digital divide ==ช่องว่างดิจิทัล==",
        ],
      },
      {
        badge: "③ ศัพท์วิชาการ & Reading 12 คำ",
        subtitle: "ตัวตัดเชือกข้อสอบระดับกลาง–ยาก",
        bullets: [
          "exacerbate ==ซ้ำเติมให้แย่ลง== ↔ alleviate / mitigate ==บรรเทา/ลดความรุนแรง==",
          "disparity ==ความเหลื่อมล้ำ== · reluctant ==ลังเล/ไม่เต็มใจ== · sufficient ==เพียงพอ==",
          "prolonged / chronic ==ยืดเยื้อ/เรื้อรัง== · severe ==รุนแรงหนัก== · shrink ==หดตัว/ลดลง==",
          "prioritize ==จัดลำดับก่อน== · streamline ==ปรับให้ไวขึ้น== · promptly ==ทันท่วงที== · prior to ==ก่อนหน้า==",
        ],
      },
      {
        badge: "④ Phrasal Verbs & สำนวน 12 คำ",
        subtitle: "ออกสอบ Conversation & Cloze แทบทุกปี",
        bullets: [
          "carry out ==ดำเนินการ== · put off ==เลื่อน== · call off ==ยกเลิก== · look into ==ตรวจสอบ==",
          "turn down ==ปฏิเสธ== · run out of ==หมดเกลี้ยง== · give a hand ==ยื่นมือช่วย==",
          "under the weather ==ไม่สบาย== · call it a day ==เลิกงานวันนี้== · in writing ==เป็นลายลักษณ์อักษร==",
          "Would you mind? → ==Not at all / Go ahead (เชิญเลย)== · ปฏิเสธสุภาพ → ==I'm afraid I can't...==",
        ],
      },
    ],
    graphTitle: "4 โครงสร้าง If-Clause (เช็กฝั่ง If vs ฝั่งผลลัพธ์)",
    graphKind: "ladder",
    graphXAxisLabel: "ประเภท If-Clause",
    graphYAxisLabel: "ระดับความสมมติ",
    graphPoints: [
      { label: "Type 0", sublabel: "Fact จริง", value: 25, displayValue: "V.1 → V.1" },
      { label: "Type 1", sublabel: "เป็นไปได้", value: 50, displayValue: "V.1 → will" },
      { label: "Type 2", sublabel: "ฝันปัจจุบัน", value: 75, displayValue: "were → would" },
      { label: "Type 3", sublabel: "สายอดีต", value: 100, displayValue: "had V.3 → w.have V.3" },
    ],
    exampleTitle: "สูตรตัดช้อยส์อังกฤษ 10 วินาที (เทียบสายอ่าน Doc Dev)",
    exampleBullets: [
      "เจอ ==Despite of== → กาทิ้งทันที! (ใช้ `Despite` หรือ `In spite of` + ==N/V-ing== เท่านั้น)",
      "เจอ ==If it will rain== → กาทิ้งทันที! (ฝั่ง If ของ Type 1 ใช้ `rains`)",
      "เจอ ==, that== หลังลูกน้ำ หรือ ==look forward to hear== → กาทิ้งทันที! (ต้อง `which/who` และ `hearing`)",
    ],
    trapOneLiner:
      "==The number of = เอกพจน์== ≠ ==A number of = พหูพจน์== · ==Despite (ไม่มี of!) + N/V-ing== · ==information/equipment ห้ามเติม s== · ==to + V-ing (look forward to / be used to)==",
  },
};
