# Python demo evaluation

Seven live FastAPI requests with independent starting diagrams, using Groq GPT-OSS 20B. Cases 1–4 used the original prompt. Cases 5–7 followed updates to the connector example and ambiguity rules. The outcomes span two revisions. No simulated provider replies.

| Case | Request | Result | Stage | ms | Tokens |
|---|---|---|---|---:|---:|
| 1 | I want a BOOK table with attributes Book ID and Title. Also create a LOAN entity. | Pass | guard | 377 | 533 |
| 2 | Add an attribute called ISBN to BOOK. | Pass | guard | 421 | 525 |
| 3 | Mark Book ID as the primary key for BOOK. | Pass | guard | 453 | 530 |
| 4 | Connect STUDENT to COURSE one-to-many. | Fail | schema | 662 | 642 |
| 5 | Add an attribute Email to the first entity. | Pass | guard | 357 | 632 |
| 6 | Mark Book ID as primary key. | Pass | guard | 510 | 721 |
| 7 | Mark Book ID as the primary key for BOOK and connect BOOK to LOAN one-to-many. | Fail | guard | 419 | 663 |

Passed 5/7. Median server time 421 ms. Total reported tokens 4246.

Drawing checks compare the entire returned diagram including missing defaults. The ambiguity check expects a neutral question asking which entity and no diagram. Input history in the context case was supplied explicitly.

Offline checks covered the 40-case routing split, atomic budget rollback, private paths, input validation, guest storage, exports, reimport and the Bookstore model round trip. These are not 40 live model results. Microphone, hosted PostgreSQL, classroom load, full visual notation review and public deployment are outside this run.

After the live run, cases 4 and 7 passed through the FastAPI endpoint with the provider disabled using a new exact-command path. Both final diagrams matched all expected fields and connector flags. This does not demonstrate model generalization.

## Current-message policy regression
Nine unit tests and offline API checks passed. A Chrome-to-FastAPI flow created GRADE and COURSE, connected them, asked which table before adding attributes, confirmed the selection only populated a draft, checked both fields after Send, and verified that an unrelated new request did not execute a pending rename. The same run covered undo/redo, reload, three exports, JSON import and mobile Send visibility. No provider calls. Earlier context cases relying on automatic positional targeting now require clarification and should be scored separately.
