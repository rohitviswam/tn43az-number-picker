#!/usr/bin/env node
/*
 * Builds data.js from the TN 43 AZ shortlist spreadsheet.
 *
 * Source: "TN 43 AZ Number Shortlist (Full Plate Total 1)" Google Sheet,
 * which was itself built from TN43AZ_available_numbers.csv (Gudalur RTO
 * available list, uploaded 12 Dec 2026).
 *
 * The sheet scored patterns only for the 107 numbers in 6000-7000 and the
 * 36 "fancy" numbers outside it. The scoring rule was recovered from those
 * 143 rows and is re-applied here to all 450 numbers so every filter and
 * sort in the app behaves consistently. SHEET_SCORES below is the full set
 * of sheet-provided values and is asserted against the computed values at
 * build time -- if the rule ever drifts, this build fails loudly.
 *
 * The app itself ships only the numbers inside RANGE_MIN..RANGE_MAX. The
 * verification above still runs against the whole 450-number sheet, so
 * narrowing the range can never quietly weaken the build-time check.
 */

'use strict';
const fs = require('fs');
const path = require('path');

// Only numbers in this inclusive range are published to the app.
const RANGE_MIN = 5900;
const RANGE_MAX = 6900;

// ---------------------------------------------------------------------------
// The 450 available TN 43 AZ numbers with a full-plate Chaldean total of 1,
// in numeric order, exactly as listed on the sheet's "All Matches" tab.
// ---------------------------------------------------------------------------
const AVAILABLE = `
5665 5908 5917 5935 5944 5953 5962 5971 5980 5989
6016 6025 6034 6043 6052 6079 6088 6097
6106 6115 6124 6133 6142 6151 6160 6169 6178 6187
6205 6214 6223 6232 6241 6250 6259 6268 6277 6286 6295
6304 6313 6322 6331 6340 6349 6358 6367 6376 6385 6394
6403 6412 6421 6430 6439 6448 6457 6466 6475 6484 6493
6502 6511 6520 6529 6538 6547 6556 6565 6574 6583 6592
6601 6610 6619 6628 6637 6646 6655 6664 6673 6682 6691
6700 6709 6718 6727 6736 6745 6754 6763 6772 6781 6790 6799
6808 6817 6826 6835 6844 6853 6862 6871 6880 6889 6898
6907 6916 6925 6934 6943 6952 6961 6970 6979 6988 6997
7006 7015 7024 7033 7042 7051 7060 7069 7078 7087 7096
7105 7114 7123 7132 7141 7150 7159 7168 7177 7186 7195
7204 7213 7222 7231 7240 7249 7258 7267 7276 7285 7294
7303 7312 7321 7330 7339 7348 7357 7366 7375 7384 7393
7402 7411 7420 7429 7438 7447 7456 7465 7474 7483 7492
7501 7510 7519 7528 7537 7546 7555 7564 7573 7582 7591
7600 7609 7618 7627 7636 7645 7654 7663 7672 7681 7690 7699
7708 7717 7726 7735 7744 7753 7762 7771 7780 7789 7798
7807 7816 7825 7834 7843 7852 7861 7870 7879 7888 7897
7906 7915 7924 7933 7942 7951 7960 7969 7978 7987 7996
8005 8014 8023 8032 8041 8050 8059 8068 8077 8086 8095
8104 8113 8122 8131 8140 8149 8158 8167 8176 8185 8194
8203 8212 8221 8230 8239 8248 8257 8266 8275 8284 8293
8302 8311 8320 8329 8338 8347 8356 8365 8374 8383 8392
8401 8410 8419 8428 8437 8446 8455 8464 8473 8482 8491
8500 8509 8518 8527 8536 8545 8554 8563 8572 8581 8590 8599
8608 8617 8626 8635 8644 8653 8662 8671 8680 8689 8698
8707 8716 8725 8734 8743 8752 8761 8770 8779 8788 8797
8806 8815 8824 8833 8842 8851 8860 8869 8878 8887 8896
8905 8914 8923 8932 8941 8950 8959 8968 8977 8986 8995
9004 9013 9022 9031 9040 9049 9058 9067 9076 9085 9094
9103 9112 9121 9130 9139 9148 9157 9166 9175 9184 9193
9202 9211 9220 9229 9238 9247 9256 9265 9274 9283 9292
9301 9310 9319 9328 9337 9346 9355 9364 9373 9382 9391
9400 9409 9418 9427 9436 9445 9454 9463 9472 9481 9490 9499
9508 9517 9526 9535 9544 9553 9562 9571 9580 9589 9598
9607 9616 9625 9634 9643 9652 9661 9670 9679 9688 9697
9706 9715 9724 9733 9742 9751 9760 9769 9778 9787 9796
9805 9814 9823 9832 9841 9850 9859 9868 9877 9886 9895
9904 9913 9922 9931 9940 9949 9958 9967 9976 9985 9994
`.trim().split(/\s+/);

// ---------------------------------------------------------------------------
// Chaldean values for the fixed series characters, from the sheet's "Method".
// ---------------------------------------------------------------------------
const CHALDEAN = { T: 4, N: 5, A: 1, Z: 7, '4': 4, '3': 3 };
const PREFIX = 'TN43AZ';
const PREFIX_TOTAL = [...PREFIX].reduce((t, c) => t + CHALDEAN[c], 0); // 24
const TARGET_TOTAL = 1;

const reduceToDigit = (n) => {
  while (n > 9) n = String(n).split('').reduce((t, d) => t + +d, 0);
  return n;
};

// ---------------------------------------------------------------------------
// Pattern rules, recovered from the 143 scored rows on the sheet.
//
// Base scores are additive. "Starts with a pair" only counts for a number
// with no larger pattern; "Ends with a pair" counts on top of a triple,
// three-of-a-kind or 3-digit sequence, but is absorbed by a mirror, ABAB,
// AABB, round hundred or double-zero-middle.
// ---------------------------------------------------------------------------
const BASE = {
  'Mirror / palindrome': 55,
  'Repeating pair (ABAB)': 55,
  'Triple run': 55,
  'Double-double (AABB)': 50,
  'Full sequence': 50,
  'Three of a kind': 40,
  'Round hundred': 40,
  '3-digit sequence': 20,
  'Double zero middle': 20,
  'Ends with a pair': 8,
  'Starts with a pair': 8,
};

// Plain-language wording for the app. The sheet's own labels stay as the key
// so the build-time check below can compare against it directly.
const FRIENDLY = {
  'Mirror / palindrome': 'Reads the same forwards and backwards',
  'Repeating pair (ABAB)': 'Same two digits repeated',
  'Triple run': 'Three of the same digit together',
  'Double-double (AABB)': 'A double, then another double',
  'Full sequence': 'Four digits in a row',
  'Three of a kind': 'The same digit three times',
  'Round hundred': 'Ends in two zeros',
  '3-digit sequence': 'Three digits in a row',
  'Double zero middle': 'Two zeros in the middle',
  'Ends with a pair': 'Ends in a double',
  'Starts with a pair': 'Starts with a double',
  'Plain': 'No special pattern',
};

// Filter groups used by the app's pattern chips.
const GROUP = {
  'Mirror / palindrome': 'mirror',
  'Repeating pair (ABAB)': 'repeat',
  'Double-double (AABB)': 'repeat',
  'Triple run': 'triple',
  'Three of a kind': 'triple',
  'Full sequence': 'sequence',
  '3-digit sequence': 'sequence',
  'Round hundred': 'round',
  'Double zero middle': 'round',
  'Ends with a pair': 'pair',
  'Starts with a pair': 'pair',
};

function analyse(last4) {
  const d = [...last4].map(Number);
  const [a, b, c, e] = d;
  const counts = {};
  d.forEach((x) => (counts[x] = (counts[x] || 0) + 1));

  const isMirror = a === e && b === c;
  const isABAB = a === c && b === e && a !== b;
  const isAABB = a === b && c === e && a !== c;
  const quad = a === b && b === c && c === e;
  const tripleStart = a === b && b === c && c !== e;
  const tripleEnd = b === c && c === e && a !== b;
  const isTriple = !quad && (tripleStart || tripleEnd);
  const hasThree = Object.values(counts).some((n) => n === 3);
  const isThreeOfKind = !quad && hasThree && !isTriple;

  const run = (p, q, r, step) => d[q] - d[p] === step && d[r] - d[q] === step;
  const isFullSeq =
    (e - c === 1 && c - b === 1 && b - a === 1) ||
    (e - c === -1 && c - b === -1 && b - a === -1);
  const isSeq3 =
    !isFullSeq &&
    (run(0, 1, 2, 1) || run(0, 1, 2, -1) || run(1, 2, 3, 1) || run(1, 2, 3, -1));

  const isRoundHundred = c === 0 && e === 0;
  const isDoubleZeroMid = !isRoundHundred && b === 0 && c === 0;

  const major =
    isMirror || isABAB || isAABB || isTriple || isThreeOfKind ||
    isFullSeq || isSeq3 || isRoundHundred || isDoubleZeroMid;

  const absorbsPair = isMirror || isABAB || isAABB || isRoundHundred || isDoubleZeroMid;
  const endsPair = c === e && !absorbsPair;
  const startsPair = a === b && !major;

  const labels = [];
  if (isMirror) labels.push('Mirror / palindrome');
  if (isABAB) labels.push('Repeating pair (ABAB)');
  if (isAABB) labels.push('Double-double (AABB)');
  if (isTriple) labels.push('Triple run');
  if (isThreeOfKind) labels.push('Three of a kind');
  if (isFullSeq) labels.push('Full sequence');
  if (isSeq3) labels.push('3-digit sequence');
  if (isRoundHundred) labels.push('Round hundred');
  if (isDoubleZeroMid) labels.push('Double zero middle');
  if (endsPair) labels.push('Ends with a pair');
  if (startsPair) labels.push('Starts with a pair');

  const digitSum = d.reduce((t, x) => t + x, 0);
  const eights = counts[8] || 0;

  let score = labels.reduce((t, l) => t + BASE[l], 0);
  if (digitSum === 22) score += 5;
  if (digitSum === 13) score -= 5;
  if (eights === 0) score += 5;
  if (eights >= 2) score -= 10;
  score = Math.max(0, score);

  return {
    last4,
    pattern: labels.length ? labels.join(', ') : 'Plain',
    labels,
    score,
    digitSum,
    reducesTo: reduceToDigit(digitSum),
    fullTotal: reduceToDigit(PREFIX_TOTAL + digitSum),
    eights,
    groups: [...new Set(labels.map((l) => GROUP[l]).filter(Boolean))],
    friendly: labels.length
      ? labels.map((l) => FRIENDLY[l]).join(' · ')
      : FRIENDLY['Plain'],
  };
}

// ---------------------------------------------------------------------------
// Every pattern/score the sheet stated, for build-time verification.
// ---------------------------------------------------------------------------
const SHEET_SCORES = `
6556|Mirror / palindrome|65
6565|Repeating pair (ABAB)|65
6664|Triple run|65
6655|Double-double (AABB)|60
6466|Three of a kind, Ends with a pair|58
6646|Three of a kind|50
6700|Round hundred|40
6547|3-digit sequence|30
6781|3-digit sequence|25
6277|Ends with a pair|18
6619|Starts with a pair|18
6637|Starts with a pair|18
6673|Starts with a pair|18
6691|Starts with a pair|18
6628|Starts with a pair|13
6682|Starts with a pair|13
6799|Ends with a pair|13
6844|Ends with a pair|13
6079|Plain|10
6097|Plain|10
6169|Plain|10
6259|Plain|10
6295|Plain|10
6349|Plain|10
6367|Plain|10
6376|Plain|10
6394|Plain|10
6439|Plain|10
6457|Plain|10
6475|Plain|10
6493|Plain|10
6529|Plain|10
6574|Plain|10
6592|Plain|10
6709|Plain|10
6727|Plain|10
6736|Plain|10
6745|Plain|10
6754|Plain|10
6763|Plain|10
6772|Plain|10
6790|Plain|10
6907|Plain|10
6916|Plain|10
6925|Plain|10
6934|Plain|10
6943|Plain|10
6952|Plain|10
6961|Plain|10
6970|Plain|10
6133|Ends with a pair|8
6322|Ends with a pair|8
6511|Ends with a pair|8
6601|Starts with a pair|8
6610|Starts with a pair|8
6178|Plain|5
6187|Plain|5
6268|Plain|5
6286|Plain|5
6358|Plain|5
6385|Plain|5
6448|Plain|5
6484|Plain|5
6538|Plain|5
6583|Plain|5
6718|Plain|5
6817|Plain|5
6826|Plain|5
6835|Plain|5
6853|Plain|5
6862|Plain|5
6871|Plain|5
6979|Plain|5
6997|Plain|5
6088|Ends with a pair|3
6016|Plain|0
6025|Plain|0
6034|Plain|0
6043|Plain|0
6052|Plain|0
6106|Plain|0
6115|Plain|0
6124|Plain|0
6142|Plain|0
6151|Plain|0
6160|Plain|0
6205|Plain|0
6214|Plain|0
6223|Plain|0
6232|Plain|0
6241|Plain|0
6250|Plain|0
6304|Plain|0
6313|Plain|0
6331|Plain|0
6340|Plain|0
6403|Plain|0
6412|Plain|0
6421|Plain|0
6430|Plain|0
6502|Plain|0
6520|Plain|0
6808|Plain|0
6880|Plain|0
6889|Plain|0
6898|Plain|0
6988|Ends with a pair|0
7555|Triple run, Ends with a pair|73
5665|Mirror / palindrome|65
7447|Mirror / palindrome|65
7474|Repeating pair (ABAB)|65
7771|Triple run|65
9229|Mirror / palindrome|65
9292|Repeating pair (ABAB)|65
7222|Triple run, Ends with a pair|63
7654|Full sequence|60
7744|Double-double (AABB)|60
9922|Double-double (AABB)|60
9994|Triple run|60
7177|Three of a kind, Ends with a pair|58
7888|Triple run, Ends with a pair|53
9499|Three of a kind, Ends with a pair|53
7717|Three of a kind|50
8338|Mirror / palindrome|50
8383|Repeating pair (ABAB)|50
8833|Double-double (AABB)|45
8887|Triple run|45
9949|Three of a kind|45
7600|Round hundred|40
9400|Round hundred|40
8788|Three of a kind, Ends with a pair|38
8500|Round hundred|35
7456|3-digit sequence|30
8878|Three of a kind|30
9877|3-digit sequence, Ends with a pair|28
8761|3-digit sequence|25
7006|Double zero middle|20
7123|3-digit sequence|20
7321|3-digit sequence|20
7789|3-digit sequence|20
7897|3-digit sequence|20
7987|3-digit sequence|20
9004|Double zero middle|20
`.trim().split('\n').map((l) => l.split('|'));

// ---------------------------------------------------------------------------
// The 17 hand-picked favourites from the sheet's "Top Picks" tab.
// ---------------------------------------------------------------------------
const TOP_PICKS = [
  ['6556', 'My top pick. Reads the same both ways (65-56). Digit sum 22 is a master number, and there is no 8.'],
  ['6565', 'Easy to say: sixty-five, sixty-five. Digit sum 22, no 8.'],
  ['6655', 'Double six, double five. Digit sum 22, no 8.'],
  ['6664', 'Triple six, then 4. Digit sum 22, no 8.'],
  ['6466', 'Three sixes and ends on a pair. Digit sum 22, no 8.'],
  ['6646', 'Three sixes. Digit sum 22, no 8.'],
  ['6700', 'Sixty-seven hundred, the easiest to say. Digit sum is 13, which some Chaldean readers prefer to avoid.'],
  ['7654', 'Counts down 7-6-5-4. Digit sum 22, no 8.'],
  ['7474', 'Seventy-four, seventy-four. Digit sum 22, no 8.'],
  ['7447', 'Reads the same both ways. Digit sum 22, no 8.'],
  ['5665', 'Reads the same both ways, and it is the lowest number on the list. Digit sum 22, no 8.'],
  ['9229', 'Reads the same both ways. Digit sum 22, no 8.'],
  ['9292', 'Ninety-two, ninety-two. Digit sum 22, no 8.'],
  ['7744', 'Double seven, double four. Digit sum 22, no 8.'],
  ['9922', 'Double nine, double two. Digit sum 22, no 8.'],
  ['7555', 'Seven, then triple five. Digit sum 22, no 8.'],
  ['7771', 'Triple seven, then 1. Digit sum 22, no 8.'],
];

// ---------------------------------------------------------------------------
// Build + verify
// ---------------------------------------------------------------------------
function main() {
  if (AVAILABLE.length !== 450) {
    throw new Error(`expected 450 numbers, got ${AVAILABLE.length}`);
  }
  if (new Set(AVAILABLE).size !== 450) {
    throw new Error('duplicate numbers in the available list');
  }

  const picks = new Map(TOP_PICKS);
  const rows = AVAILABLE.map((n) => analyse(n));

  // Every number on the sheet is there because the full plate totals 1.
  const wrong = rows.filter((r) => r.fullTotal !== TARGET_TOTAL);
  if (wrong.length) {
    throw new Error(`${wrong.length} numbers do not total ${TARGET_TOTAL}: ` +
      wrong.slice(0, 5).map((r) => r.last4).join(', '));
  }

  // Check the recovered pattern rule against every value the sheet stated.
  const byNum = new Map(rows.map((r) => [r.last4, r]));
  const mismatches = [];
  for (const [num, pattern, score] of SHEET_SCORES) {
    const r = byNum.get(num);
    if (!r) { mismatches.push(`${num}: not in available list`); continue; }
    if (r.pattern !== pattern) mismatches.push(`${num}: pattern "${r.pattern}" != sheet "${pattern}"`);
    if (r.score !== +score) mismatches.push(`${num}: score ${r.score} != sheet ${score}`);
  }
  if (mismatches.length) {
    console.error(`\nFAILED: ${mismatches.length} mismatch(es) vs the spreadsheet:`);
    mismatches.forEach((m) => console.error('  ' + m));
    process.exit(1);
  }

  // Everything above was checked against the whole sheet. Only now does the
  // published range get carved out, and the hand-picked favourites are
  // renumbered so "Pick no. 1..N" stays contiguous inside it.
  const inRange = rows.filter((r) => +r.last4 >= RANGE_MIN && +r.last4 <= RANGE_MAX);
  if (!inRange.length) {
    throw new Error(`no numbers in ${RANGE_MIN}-${RANGE_MAX}`);
  }
  const pickOrder = TOP_PICKS
    .map(([n]) => n)
    .filter((n) => inRange.some((r) => r.last4 === n));
  inRange.forEach((r, i) => {
    r.index = i + 1;
    r.topPick = pickOrder.indexOf(r.last4) + 1;
    r.why = picks.get(r.last4) || '';
  });

  const payload = {
    meta: {
      series: 'TN 43 AZ',
      rto: 'Gudalur RTO',
      prefixTotal: PREFIX_TOTAL,
      targetTotal: TARGET_TOTAL,
      source: 'TN43AZ_available_numbers.csv, uploaded 12 Dec 2026',
      count: inRange.length,
      sheetCount: rows.length,
      rangeMin: RANGE_MIN,
      rangeMax: RANGE_MAX,
      generated: new Date().toISOString().slice(0, 10),
    },
    plates: inRange.map((r) => ({
      n: r.last4,
      p: r.pattern,
      f: r.friendly,
      s: r.score,
      d: r.digitSum,
      e: r.eights,
      g: r.groups,
      t: r.topPick,
      w: r.why,
    })),
  };

  const out = path.join(__dirname, '..', 'data.js');
  fs.writeFileSync(out,
    '/* Generated by tools/generate-data.js - do not edit by hand. */\n' +
    'window.PLATE_DATA = ' + JSON.stringify(payload) + ';\n');

  const verified = SHEET_SCORES.length;
  console.log(`OK  ${verified}/${verified} sheet-scored numbers match the recovered rule`);
  console.log(`OK  all ${rows.length} sheet numbers have a full-plate total of ${TARGET_TOTAL}`);
  console.log(`OK  ${inRange.length} numbers in ${RANGE_MIN}-${RANGE_MAX} written to data.js`);
  console.log(`    ${inRange.filter((r) => r.eights === 0).length} with no 8, ` +
    `${inRange.filter((r) => r.score >= 20).length} with a clear pattern, ` +
    `${pickOrder.length} hand-picked favourites`);
}

main();
