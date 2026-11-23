# Phase 1 collection and analysis handoff

Prepared: 23 November 2026. No participant responses or interviews were supplied for this work. The files under `templates/` are empty templates, not collected evidence.

## Collection sequence

1. Complete supervisor review, approved protocol, participant information, contact details and required permission. Record a frozen instrument version and any approved translations.
2. Invite eligible volunteers through approved channels. Use the [invitation](templates/recruitment-invitation.md) only after its missing fields are completed. Do not recruit people during an active roadside emergency or ask anyone to drive or inspect a vehicle.
3. Screen against approved eligibility and obtain required consent before questions. Offer a copy of the information sheet and explain skipping, withdrawal and recording choices.
4. Assign a random code. Record eligibility, consent, instrument version and completion status in the private collection register. Keep contact information and signed consent separate. The blank register contains no name or contact fields.
5. Collect answers without substituting researcher guesses for missing answers. For interviews record the separate audio and quotation choices; notes-only participation is allowed.
6. Review responses for accidental identifiers and record approved exclusions, withdrawals and deviations. Preserve the original data privately and a reproducible cleaning log.

## Survey codebook and branching

Use the text options in research-instruments.md as the authoritative question wording. The blank CSV uses `q01` through `q18`; Q12 has nine separate columns. Multi-select answers use semicolon-separated option codes. Codes: Q5 `no_start;dim_or_weak;warning;power_or_stall;noise_or_vibration;overheat_or_steam;tyre;brake;fuel;smoke_or_leak;other;unsure`; Q7 `availability;service_needed;vehicle;travel;trust;price;communication;towing;other;none`; Q11 `availability;eta;distance;vehicle;specialty;rating;price;towing;contact;other`; Q16 `accepted;eta;en_route;arrived;towing;completed;other`. Store other-text separately. Use the question's text options for other categorical fields.

- Q4: only `Yes` is eligible for Q5-Q9. `No`, `Unsure`, `Prefer not to say` and skipped Q4 bypass those questions. Do not code structural skips as negative experiences.
- Q11: at most five choices. Q12: all nine fixed factors are rated independently of Q11, each 1-5 or `Not sure`.
- Q10 and Q15: preserve their 1-5 scales and `Unsure` option. Do not replace uncertainty with the middle score.
- Blank means skipped/missing; `Prefer not to say`, `Unsure`, `Not sure` and structural skip remain distinguishable. Structural skip is derived from Q4 rather than invented as an observed answer.
- Q7 `none` must not appear with another difficulty. Q5 `unsure` must not appear with specific reported symptoms. Resolve ambiguity through the approved data-cleaning process without rewriting participant meaning.
- Eligibility and required consent are screening records, not optional survey answers. A decline ends collection without retaining responses beyond the approved process.

## Analysis plan

Report approached, eligible, consented, completed, withdrawn and analyzed counts separately, when known. Never infer recruitment counts from the number of response rows. Targets of 30-50 users and 8-15 providers are not actual sample counts or mandatory guarantees; report any shortfall and supervisor-approved changes.

For each survey question, report eligible respondents, answered, skipped, uncertainty/refusal and each response count. For Q5-Q9, eligibility is Q4=Yes. For multi-select questions, the denominator is respondents answering that question, not the total number of selections; percentages can exceed 100% in total. Show ordinal rating distributions and median where helpful. Keep recalled waiting time distinct from measured system response time. Do not infer population prevalence from this convenience sample.

For interviews, start a provisional codebook around symptom language, availability, compatibility, travel, price/trust, towing and privacy. Read each transcript or note set, add emergent themes, preserve de-identified excerpts, and record coding decisions and disagreements. Report participant denominators for themes only when each participant's coverage supports that count. State when only one researcher coded. Do not claim inter-rater agreement without independent coding and a specified method.

Link each supported finding to an existing FR/NFR or a proposed change using the [evidence-to-requirement template](templates/evidence-to-requirement.csv). Record contradicting evidence and scope decisions. No theme or quote in a blank template is a finding. Distinguish these requirements interviews from later model label review and Phase 8 usability/SUS collection.

## Evidence required to close the remaining tasks

| Task | Closure evidence |
|---|---|
| P1-10 | Approval reference, recruitment/consent register, actual survey count and response version; document feasible sample and any shortfall. |
| P1-11 | Approval reference, consent/recording choices, actual interview register and de-identified notes/transcripts; document sample limitations. |
| P1-12 | Cleaning/exclusion log, question denominators, summary tables, interview coding trail, limitations and an evidence-to-requirement change log. |

Completed registers, recordings, response files and signed consent belong in approved private storage. `data/private/` is Git-ignored but is not by itself approved encrypted storage. Publish only approved de-identified summaries and evidence references.
