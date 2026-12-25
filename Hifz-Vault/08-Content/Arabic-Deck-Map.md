---
title: "Arabic Deck Map"
status: documented
tags: [content, design]
created: 2026-11-29
updated: 2026-12-23
---
Hifz is an Arabic-first product, and most authored decks carry Arabic titles and folder names.
This map reads the 16 `.deck` exports in `decks/`; Arabic names are kept verbatim and never translated or reordered.

## Why Arabic is first-class

- The public page is Arabic-first with `dir="rtl"`.
- Amiri is the Arabic face, self-hosted with the other fonts.
- The app offers English and العربية, and Arabic text is rendered with its own direction and sizing.
- The server stores Arabic strings as plain text. It trims and length-caps them, but it never translates, reshapes or reorders them.

## Deck map

Counts come from the authored exports in `decks/` on 2026-12-23. They are content counts, not live server totals.

| Deck | Cards | Chapter folders | Exam folders |
| --- | --- | --- | --- |
| أحياء | 602 | 6 | 6 |
| أدب | 590 | 10 | 4 |
| أسس الإحصاء | 487 | 6 | 6 |
| التربية الإسلامية | 547 | 6 | 4 |
| الفلسفة | 353 | 23 | 0 |
| المطالعة والإنشاء | 116 | 15 | 0 |
| انجليزي | 531 | 8 | 3 |
| تاريخ | 164 | 0 | 3 |
| تقنية المعلومات | 489 | 7 | 5 |
| جغرافية البيئة | 187 | 5 | 0 |
| رياضيات | 120 | 8 | 3 |
| عربي | 645 | 10 | 6 |
| علم الاجتماع وتطبيقاته | 157 | 5 | 0 |
| فيزياء ميكانيكا | 256 | 6 | 5 |
| فيزياء | 306 | 9 | 3 |
| كيمياء | 743 | 7 | 9 |

Total: 6,293 cards across 16 exports.

## Exam folders present

- كيمياء: 2010-2011, 2011-2012, 2012-2013, 2013-2014, 2014-2015, 2018-2019, 2020-2021, 2021/2022, دور التاني 2021/2022
- أحياء: 2014-2015, 2015-2016, 2018-2019, 2020-2021, 2021-2022, دور التاني 2021/2022
- عربي: 2015-2016, 2016-2017, 2017-2018, 2018-2019, 2020-2021, 2021-2022
- أسس الإحصاء: 2012-2013, 2014-2015, 2015-2016, 2018-2019, 2020-2021, 2021-2022
- تقنية المعلومات: 2014-2015, 2016-2017, 2018-2019, 2020-2021, 2021-2022
- فيزياء ميكانيكا: 2014-2015, 2015-2016, 2018-2019, 2020-2021, 2021-2022
- التربية الإسلامية: 2016-2017, 2017-2018, 2020-2021, 2021-2022
- أدب: 2015-2016, 2016-2017, 2018-2019, 2020-2021
- انجليزي: 2020-2021, 2021-2022, 2023-2024
- رياضيات: 2014-2015, 2015-2016, 2018-2019
- فيزياء: 2014-2015, 2018-2019, 2021-2022
- تاريخ: 2016-2017, 2020-2021, 2021-2022

## Chapter label examples

Chapter names are free text. Examples kept verbatim:

- `الوحدة الاولى`, `الوحدة الثانية` (أحياء)
- `الباب الاول`, `الباب الثاني` (كيمياء)
- `النحو: الجملة الفعلية`, `الصرف: المشتقات` (عربي)
- `الفصل الأول: نظرية الاحتمالات` (أسس الإحصاء)
- `Unit 1: Health Matters` (انجليزي)

The full list for a deck is inside its `.deck` file and in the app's folder picker.

## Gaps

The live server store may hold different counts than the exports, and older vault notes quoted other totals. This note quotes only the exports it read. Production totals are `unknown` until the live store is counted.

## Related
- [[Deck-Structure]]
- [[Card-Format]]
- [[Arabic-Typography-and-RTL]]
- [[How-to-Add-a-New-Deck]]
