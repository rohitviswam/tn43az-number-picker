# TN 43 AZ — Pick Our Number

A plain-language picker for choosing a **TN 43 AZ** vehicle registration number
from the numbers still available at the Gudalur RTO.

Built for someone who does not want to read a spreadsheet: big number plates,
plain-English filters, and a shortlist that is saved on the phone.

## What is in the list

All **450** available numbers whose **full plate total is 1** under Chaldean
numerology. The series `TN 43 AZ` is worth 24, which reduces to 6, so the last
four digits must add up to **13, 22 or 31** for the whole plate to come to 1.

- **107** of them fall in the 6000–7000 range
- **248** contain no 8
- **45** have a clear, easy-to-remember pattern
- **17** are the hand-picked favourites shown on the first tab

## The data

`data.js` is generated — do not edit it by hand. It is built from the
"TN 43 AZ Number Shortlist (Full Plate Total 1)" spreadsheet, which was itself
built from `TN43AZ_available_numbers.csv` (Gudalur RTO available list,
12 December 2026).

```bash
node tools/generate-data.js
```

The spreadsheet scored patterns for only 143 of the 450 numbers. The scoring
rule was recovered from those rows and is re-applied to all 450 so the filters
behave consistently. The build asserts the recovered rule against every value
the spreadsheet stated and **fails if a single one disagrees**, so the generated
data can never silently drift from the source.

## Running it

Any static file server will do — there is no build step and nothing is fetched
at runtime.

```bash
python3 -m http.server 8778
```
