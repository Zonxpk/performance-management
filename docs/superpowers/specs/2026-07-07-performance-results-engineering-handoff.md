# Performance Evaluation Results — Engineering Handoff

**Author:** Technical Product Owner
**Date:** 2026-07-07
**Status:** Ready for engineering estimation
**Reference implementation:** [`index.html`](../../../index.html) (clickable prototype — the source of truth for all UI states, formulas, and copy)
**Design rationale:** [`2026-07-07-performance-results-insights-design.md`](./2026-07-07-performance-results-insights-design.md)

---

## 1. Overview & Context

empeo's existing "Performance Evaluation Results" screen shows a single overall grade and a flat list of topic scores. It answers *"what did they get?"* but not *"what does it mean and what should I do about it?"*

This feature rebuilds the results view into a **decision-support report** on top of empeo's existing 360-degree model (weighted topics scored by self / manager / peer / org). The evaluation-authoring flow is unchanged; this work covers **reading, interpreting, comparing, and acting on results**.

The prototype demonstrates every state. This document is the buildable specification behind it: the data model, the formulas, the API contract, and the acceptance criteria a team needs to ship it against a real backend.

**Primary users**

| Role | Goal on this screen |
|------|--------------------|
| **Manager** | Review one report deeply; decide merit / bonus / promotion. *(Primary persona.)* |
| **HR** | Audit consistency across reports; ensure recommendations are defensible. |
| **Employee** | See their own results, trend, and how they compare to peers. |

---

## 2. User Stories & Scope

### Stories

**Manager**
- As a manager, I want to see an employee's overall grade with its trend, so I can gauge trajectory, not just a snapshot.
- As a manager, I want each dimension broken down by all four sources (self/manager/peer/org), so I can see where perceptions diverge.
- As a manager, I want the system to flag blind spots and disagreements automatically, so I don't miss them in a dense scorecard.
- As a manager, I want a transparent merit/bonus/promotion recommendation with its reasoning, so I can accept, adjust, or override it defensibly.
- As a manager, I want to compare this cycle to last year and compare two employees side by side, so calibration is grounded in evidence.
- As a manager, I want to record my merit %, bonus multiplier, and notes on the screen, so the decision is captured with the evidence.

**HR**
- As HR, I want to see the same recommendation logic every manager sees, so decisions across teams are consistent and auditable.

**Employee**
- As an employee, I want to see my results, trend, and peer percentile, so I understand where I stand and what to develop.

### In scope
- Read + render evaluation results for a completed cycle (single view).
- Year-over-year comparison (this cycle vs. prior cycle).
- Employee-vs-employee comparison (exactly two).
- Computed layers: overall %, grade band, trend, gap flags, peer percentile, recommendation.
- Recording a decision (merit %, bonus ×, notes) against a cycle.
- Source-visibility toggles (show/hide self/manager/peer/org).

### Out of scope
- Creating or editing evaluations, questionnaires, or weights.
- Cycle lifecycle management (opening/closing cycles).
- Notifications, approval workflows, payroll integration (the decision is *recorded*, not *executed*).
- Org-wide dashboards / analytics beyond the single-report and comparison views.

---

## 3. Domain Model

```
Employee ──< EvaluationCycle ──< Dimension ──< Topic
                   │                  │
                   │                  └── SourceScore (self, manager, peer, org)  [per dimension AND per topic]
                   │
                   ├── PeerGroup (distribution buckets + percentile)
                   ├── Synthesis (narrative summary)
                   └── Decision (merit %, bonus ×, notes)  [0..1 per manager per cycle]
```

| Entity | Description |
|--------|-------------|
| **Employee** | The person under review. Carries display identity (name, role, team, tenure, avatar) and a multi-cycle `trend` series (year → overall %). |
| **EvaluationCycle** | One completed review period (e.g. 2025). Belongs to an employee. Holds a label, a synthesis narrative, its dimensions, and its peer-group snapshot. |
| **Dimension** | A weighted competency area (e.g. "การส่งมอบงาน", weight 30). Has a `final` 0–5 score, a `SourceScore` breakdown, its topics, and a reviewer comment. |
| **Topic** | A specific behavior under a dimension, with its own weight and a `SourceScore` breakdown. Topic weights within a dimension sum to the dimension's weight. |
| **SourceScore** | Four 0–5 numbers: `self`, `manager`, `peer`, `org`. The unit of 360-degree divergence analysis. |
| **PeerGroup** | Snapshot of the comparison cohort for a cycle: distribution `buckets` (score-range → headcount, with a `you` marker) and the employee's `percentile` (see §5.6). |
| **Decision** | The manager's recorded outcome for a cycle: `merit` (%), `bonus` (×), `notes`. |

**Scale convention:** all scores are on a **0–5 scale**. `weight` and `percentile` are integers; `merit` is a percentage, `bonus` is a multiplier.

---

## 4. Data Model (Relational)

Stack-agnostic PostgreSQL-flavored DDL. This is the persisted source of truth; the API (§6) projects it into nested JSON.

```sql
CREATE TABLE employee (
    id            UUID PRIMARY KEY,
    name          TEXT NOT NULL,
    role          TEXT NOT NULL,            -- e.g. 'UX Designer (O1)'
    team          TEXT NOT NULL,
    tenure_months INTEGER NOT NULL,         -- render as 'อายุงาน X ปี Y เดือน'
    avatar        TEXT,                     -- emoji or asset ref
    accent_color  TEXT                      -- hex, for comparison theming
);

CREATE TABLE evaluation_cycle (
    id            UUID PRIMARY KEY,
    employee_id   UUID NOT NULL REFERENCES employee(id),
    year          SMALLINT NOT NULL,        -- 2025
    label         TEXT NOT NULL,            -- 'ประจำปี 2025'
    synthesis     TEXT NOT NULL,            -- narrative summary
    status        TEXT NOT NULL DEFAULT 'completed'
                  CHECK (status IN ('completed')),   -- only completed cycles are shown
    percentile    SMALLINT NOT NULL CHECK (percentile BETWEEN 0 AND 100),
    peer_role_label TEXT NOT NULL,          -- 'สาย UX/Design (28 คน)'
    UNIQUE (employee_id, year)
);

CREATE TABLE dimension (
    id            UUID PRIMARY KEY,
    cycle_id      UUID NOT NULL REFERENCES evaluation_cycle(id) ON DELETE CASCADE,
    name          TEXT NOT NULL,            -- 'การส่งมอบงาน'
    weight        SMALLINT NOT NULL CHECK (weight BETWEEN 0 AND 100),
    final_score   NUMERIC(2,1) NOT NULL CHECK (final_score BETWEEN 0 AND 5),
    comment       TEXT,
    sort_order    SMALLINT NOT NULL
);

CREATE TABLE topic (
    id            UUID PRIMARY KEY,
    dimension_id  UUID NOT NULL REFERENCES dimension(id) ON DELETE CASCADE,
    name          TEXT NOT NULL,
    weight        SMALLINT NOT NULL CHECK (weight BETWEEN 0 AND 100),
    sort_order    SMALLINT NOT NULL
);

-- One row per source, for either a dimension OR a topic (exactly one FK set).
CREATE TABLE source_score (
    id            UUID PRIMARY KEY,
    dimension_id  UUID REFERENCES dimension(id) ON DELETE CASCADE,
    topic_id      UUID REFERENCES topic(id) ON DELETE CASCADE,
    source        TEXT NOT NULL CHECK (source IN ('self','manager','peer','org')),
    score         NUMERIC(2,1) NOT NULL CHECK (score BETWEEN 0 AND 5),
    CHECK ((dimension_id IS NULL) <> (topic_id IS NULL)),
    UNIQUE (dimension_id, source),
    UNIQUE (topic_id, source)
);

-- Peer-distribution buckets for the cycle's percentile chart.
CREATE TABLE peer_bucket (
    id            UUID PRIMARY KEY,
    cycle_id      UUID NOT NULL REFERENCES evaluation_cycle(id) ON DELETE CASCADE,
    range_label   TEXT NOT NULL,            -- '80–90'
    headcount     SMALLINT NOT NULL,
    contains_you  BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order    SMALLINT NOT NULL
);

CREATE TABLE decision (
    id            UUID PRIMARY KEY,
    cycle_id      UUID NOT NULL REFERENCES evaluation_cycle(id) ON DELETE CASCADE,
    manager_id    UUID NOT NULL REFERENCES employee(id),
    merit_pct     NUMERIC(4,1),             -- nullable until recorded
    bonus_mult    NUMERIC(3,1),
    notes         TEXT DEFAULT '',
    updated_at    TIMESTAMPTZ NOT NULL,
    UNIQUE (cycle_id, manager_id)
);
```

**Data integrity rules**
- Topic weights within a dimension **must sum to that dimension's `weight`**. Enforce in the authoring flow (out of scope here) or a nightly check; the results view assumes it holds.
- Every dimension and every topic must have exactly four `source_score` rows (one per source).
- `trend` is derived by ordering an employee's cycles by `year` and reading each cycle's overall % (see §5.1) — not stored.

---

## 5. Business Logic Specifications

These are the exact formulas the prototype computes. All are **deterministic** functions of stored data — the same inputs always produce the same recommendation, which is what makes the output auditable. Compute server-side and return in the API response (§6); do not rely on clients re-deriving them.

### 5.1 Overall score (per cycle)

Weighted mean of dimension finals, normalized to a percentage.

```
weightedMean = Σ(dimension.final_score × dimension.weight) / Σ(dimension.weight)   // 0..5
overallPct   = round(weightedMean × 20)                                            // 0..100
```

> **Worked example — Bank / 2025:** dims (4.6×30 + 3.6×25 + 4.3×25 + 4.2×20) / 100 = 4.185 → ×20 = 83.7 → **84%**.

### 5.2 Grade band

```
overallPct >= 90 → 'Excellence'   (ดีเยี่ยม)
overallPct >= 80 → 'Exceeds'      (เกินความคาดหวัง)
overallPct >= 65 → 'Meets'        (ตามเป้าหมาย)
else             → 'Below'        (ต่ำกว่าเป้าหมาย)
```

### 5.3 Trend direction

Over the employee's ordered `trend` series (earliest → latest overall %):

```
delta = latest.pct - earliest.pct
delta >=  4 → 'up'    (แนวโน้มดีขึ้น ↗)
delta <= -4 → 'down'  (แนวโน้มลดลง ↘)
else        → 'flat'  (แนวโน้มคงที่ →)
```

### 5.4 Previous cycle

`prevCycle = the cycle for (year − 1)` if it exists and has dimension data, else `null`. Used to enable/disable the year-over-year comparison.

### 5.5 Gap flags (per dimension)

Computed from a dimension's `SourceScore`. **First matching rule wins**; if none match, no flag. Let `others = mean(manager, peer, org)` and `spread = max(all four) − min(all four)`.

| Order | Condition | Flag | Color | Meaning |
|-------|-----------|------|-------|---------|
| 1 | `self − others ≥ 1.0` | `อาจเป็นจุดบอด` | amber | Rates self well above others — possible blind spot. |
| 2 | `others − self ≥ 1.0` | `ประเมินตนเองต่ำไป` | blue | Others rate higher than self — undervalues self. |
| 3 | `abs(manager − peer) ≥ 1.0` | `ต้องปรับเทียบ` | red | Manager and peers disagree — needs calibration. |
| 4 | `others ≥ 4.0 AND spread ≤ 0.8` | `จุดแข็งที่สอดคล้อง` | green | High and consistent across all sources — confirmed strength. |

The amber "blind spot" flag also feeds the recommendation (§5.7).

### 5.6 Peer percentile

Stored per cycle. **Lower is better** — `percentile: 22` means top 22% of the role cohort. The `peer_bucket` rows render the distribution histogram with the employee's bucket marked (`contains_you`).

### 5.7 Recommendation engine (per cycle)

Given `overallPct`, `band`, `trendDir`, and `percentile`:

**Merit %** — band sets the range; position within the range is nudged by trend + percentile.

```
meritRange = { Excellence:[8,10], Exceeds:[5,7], Meets:[3,4], Below:[0,2] }[band]
merit = meritRange.max                                   // default: top of band
if (trendDir != 'up' AND percentile > 25):
    merit = meritRange.min                               // not rising & not top-quartile → bottom of band
```

**Bonus multiplier** — fixed by band:

```
bonus = { Excellence:1.5, Exceeds:1.2, Meets:1.0, Below:0.5 }[band]
```

**Promotion readiness** — `blindSpot = any dimension has the amber 'อาจเป็นจุดบอด' flag`.

```
if band == 'Excellence' AND trendDir == 'up' AND percentile <= 25:
    ready = 'ready';  promo = 'พร้อมเลื่อนตำแหน่ง'
elif band in ('Excellence','Exceeds') AND trendDir == 'up':
    ready = 'soon'
    promo = blindSpot
        ? 'เตรียมเลื่อนตำแหน่ง — ปิด gap การทำงานร่วมกันก่อน'
        : 'เตรียมเลื่อนตำแหน่งภายใน 6 เดือน'
else:
    ready = 'hold';   promo = 'พัฒนาก่อนพิจารณาเลื่อนตำแหน่ง'
```

> **Worked examples** (verified against the prototype):
> - **Bank / 2025** — 84% Exceeds, trend up, pctile 22 → merit **7%**, bonus **1.2×**, promo **'soon'** (has an amber blind-spot on การทำงานร่วมกัน, so "ปิด gap ... ก่อน").
> - **Oat / 2025** — 61% Below, trend down, pctile > 25 → merit **0%** (range `[0,2]` default max 2, nudged to min 0 because trend ≠ up *and* pctile > 25), bonus **0.5×**, promo **'hold'**.

The recommendation is **advisory**. The manager records the actual decision (§6.4), which may differ.

---

## 6. REST API Contract (OpenAPI 3.1)

All computed fields (§5) are returned by the server. Reads are resource-nested to match how the screen consumes them.

```yaml
openapi: 3.1.0
info:
  title: empeo Performance Results API
  version: 1.0.0
paths:
  /employees/{employeeId}/cycles/{year}:
    get:
      summary: Full evaluation report for one cycle (drives the single view)
      parameters:
        - { name: employeeId, in: path, required: true, schema: { type: string, format: uuid } }
        - { name: year, in: path, required: true, schema: { type: integer } }
      responses:
        '200': { description: OK, content: { application/json: { schema: { $ref: '#/components/schemas/CycleReport' } } } }
        '403': { $ref: '#/components/responses/Forbidden' }
        '404': { $ref: '#/components/responses/NotFound' }

  /employees/{employeeId}/cycles:
    get:
      summary: List an employee's completed cycles + trend series (for year selector & trend chart)
      responses:
        '200':
          description: OK
          content:
            application/json:
              schema:
                type: object
                properties:
                  employee: { $ref: '#/components/schemas/Employee' }
                  trend:
                    type: array
                    items: { type: object, properties: { year: {type: integer}, overallPct: {type: integer} } }
                  cycles:
                    type: array
                    items: { type: object, properties: { year: {type: integer}, label: {type: string}, overallPct: {type: integer}, grade: {type: string} } }

  /comparisons/employees:
    get:
      summary: Side-by-side comparison of exactly two employees for a given year
      parameters:
        - { name: employeeIds, in: query, required: true, description: 'Exactly two, comma-separated', schema: { type: string } }
        - { name: year, in: query, required: true, schema: { type: integer } }
      responses:
        '200':
          description: OK
          content:
            application/json:
              schema: { type: array, minItems: 2, maxItems: 2, items: { $ref: '#/components/schemas/CycleReport' } }
        '400': { description: 'employeeIds must contain exactly two ids' }

  /employees/{employeeId}/cycles/{year}/decision:
    put:
      summary: Record or update the manager's decision for a cycle (upsert)
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: '#/components/schemas/DecisionInput' }
      responses:
        '200': { description: Saved, content: { application/json: { schema: { $ref: '#/components/schemas/Decision' } } } }
        '403': { $ref: '#/components/responses/Forbidden' }
        '422': { description: 'Validation failed (e.g. merit out of range)' }

components:
  responses:
    Forbidden: { description: 'Caller lacks visibility for this resource' }
    NotFound:  { description: 'Employee or completed cycle not found' }
  schemas:
    Employee:
      type: object
      properties:
        id: { type: string, format: uuid }
        name: { type: string }
        role: { type: string }
        team: { type: string }
        tenure: { type: string, description: 'Rendered, e.g. อายุงาน 2 ปี 6 เดือน' }
        avatar: { type: string }
        accent: { type: string, description: 'hex' }
    SourceScore:
      type: object
      required: [self, manager, peer, org]
      properties:
        self: { type: number, minimum: 0, maximum: 5 }
        manager: { type: number, minimum: 0, maximum: 5 }
        peer: { type: number, minimum: 0, maximum: 5 }
        org: { type: number, minimum: 0, maximum: 5 }
    Topic:
      type: object
      properties:
        name: { type: string }
        weight: { type: integer }
        sources: { $ref: '#/components/schemas/SourceScore' }
    GapFlag:
      type: object
      nullable: true
      properties:
        label: { type: string, enum: [อาจเป็นจุดบอด, ประเมินตนเองต่ำไป, ต้องปรับเทียบ, จุดแข็งที่สอดคล้อง] }
        color: { type: string, enum: [amber, blue, red, green] }
        tip: { type: string }
    Dimension:
      type: object
      properties:
        name: { type: string }
        weight: { type: integer }
        final: { type: number, minimum: 0, maximum: 5 }
        sources: { $ref: '#/components/schemas/SourceScore' }
        topics: { type: array, items: { $ref: '#/components/schemas/Topic' } }
        comment: { type: string }
        gapFlag: { $ref: '#/components/schemas/GapFlag' }   # computed, §5.5
    Recommendation:
      type: object
      description: Computed, §5.7 — advisory
      properties:
        merit: { type: number, description: 'percent' }
        bonus: { type: number, description: 'multiplier' }
        promo: { type: string }
        ready: { type: string, enum: [ready, soon, hold] }
    CycleReport:
      type: object
      properties:
        employee: { $ref: '#/components/schemas/Employee' }
        year: { type: integer }
        label: { type: string }
        synthesis: { type: string }
        overallPct: { type: integer }        # computed §5.1
        grade: { type: string, enum: [Excellence, Exceeds, Meets, Below] }  # §5.2
        gradeTh: { type: string }
        trendDir: { type: string, enum: [up, down, flat] }                  # §5.3
        prevYear: { type: [integer, 'null'] }                               # §5.4
        percentile: { type: integer }                                       # §5.6
        peerRoleLabel: { type: string }
        peerBuckets:
          type: array
          items: { type: object, properties: { range: {type: string}, count: {type: integer}, you: {type: boolean} } }
        dimensions: { type: array, items: { $ref: '#/components/schemas/Dimension' } }
        recommendation: { $ref: '#/components/schemas/Recommendation' }
        decision: { $ref: '#/components/schemas/Decision' }
    DecisionInput:
      type: object
      properties:
        merit: { type: [number, 'null'], description: 'percent, step 0.5' }
        bonus: { type: [number, 'null'], description: 'multiplier, step 0.1' }
        notes: { type: string }
    Decision:
      allOf:
        - $ref: '#/components/schemas/DecisionInput'
        - type: object
          properties:
            updatedAt: { type: string, format: date-time }
```

---

## 7. Permissions & Visibility

The **source-visibility toggles** in the UI are a display convenience, not security — the server must enforce access independently.

| Capability | Manager (of employee) | HR | Employee (self) | Other |
|-----------|:--:|:--:|:--:|:--:|
| View own report | — | ✓ | ✓ | ✗ |
| View report they manage | ✓ | ✓ | — | ✗ |
| See per-source breakdown (self/manager/peer/org) | ✓ | ✓ | ✓* | ✗ |
| See recommendation (§5.7) | ✓ | ✓ | ✗ | ✗ |
| Compare two employees | ✓ (both must be theirs) | ✓ | ✗ | ✗ |
| Record a decision | ✓ | ✗ | ✗ | ✗ |

`*` Peer scores shown to the employee are **aggregated** (`peer` mean), never attributed to an individual reviewer — peer anonymity is a hard requirement.

`GET` on a report the caller may not see → **403**. Recording a decision as non-manager → **403**.

---

## 8. Non-Functional Requirements

- **Localization:** Thai-first. All labels, grade names, flag labels, and recommendation copy render in Thai (see enums in §6). Numbers use Arabic numerals. Architect copy for future locale addition, but Thai ships first.
- **Auditability:** recommendation output must be reproducible from stored inputs at any later date. If the formula changes, version it — a decision recorded under v1 logic must still explain itself.
- **Performance:** the single-report `GET` returns one cycle's full tree in one round trip; target < 300 ms server time. Comparison view fans out to at most two reports.
- **Accessibility:** color-coded gap flags must also carry their text label and tooltip (never color alone). Score bars need text equivalents. Keyboard-navigable toggles and controls.
- **No client-side recomputation of decisions:** clients render server-computed values; they never derive merit/bonus/grade themselves.

---

## 9. Acceptance Criteria

Given/When/Then, tied to the rules so QA can verify against the formulas.

**Overall & grade**
- Given a cycle with dims (4.6×30, 3.6×25, 4.3×25, 4.2×20), When the report loads, Then `overallPct = 84` and `grade = 'Exceeds'`.
- Given `overallPct = 65`, Then `grade = 'Meets'` (boundary is inclusive).

**Trend**
- Given trend `[72, 78, 84]`, Then `trendDir = 'up'` (delta 12 ≥ 4).
- Given trend `[80, 79, 78]`, Then `trendDir = 'flat'` (delta −2, not ≤ −4).

**Gap flags**
- Given a dimension with `self 4.7 / manager 3.1 / peer 3.2 / org 3.3`, Then flag = `อาจเป็นจุดบอด` (self − others = 4.7 − 3.2 = 1.5 ≥ 1.0), amber.
- Given `self 3.2 / manager 4.4 / peer 4.4 / org 4.3`, Then flag = `ประเมินตนเองต่ำไป` (others − self ≈ 1.17), blue.
- Given all four sources ≥ 4.0 and spread ≤ 0.8, Then flag = `จุดแข็งที่สอดคล้อง`, green.
- Given no rule matches, Then `gapFlag = null` and no badge renders.

**Recommendation**
- Given 84% / Exceeds / up / pctile 22, Then merit `7`, bonus `1.2`, ready `soon`; and because a dimension carries the amber flag, promo copy includes "ปิด gap ... ก่อน".
- Given 61% / Below / down / pctile > 25, Then merit `0`, bonus `0.5`, ready `hold`.
- Given 90% / Excellence / up / pctile ≤ 25, Then ready `ready`, promo `พร้อมเลื่อนตำแหน่ง`.

**Comparison**
- Given `employeeIds` with one id, When calling `/comparisons/employees`, Then `400`.
- Given a prior cycle does not exist, Then `prevYear = null` and the year-over-year control is disabled.

**Decision**
- Given a manager records merit 7 / bonus 1.2 / notes, When re-fetching the report, Then `decision` reflects the saved values and `updatedAt`.
- Given a non-manager PUTs a decision, Then `403` and nothing is persisted.

**Permissions**
- Given an employee views their own report, Then `recommendation` is omitted (or 403 on a direct recommendation fetch) and peer scores are aggregated only.

---

## 10. Edge Cases & Open Questions

**Edge cases (define behavior before build)**
- **Missing prior cycle:** `prevYear = null`; disable YoY compare. *(Specified.)*
- **Fewer than four sources on a dimension:** the spec assumes all four exist. If a source is genuinely absent (e.g. no peers assigned), decide: exclude from `others`/`spread` math, or block the cycle from completing. *Recommend: block at authoring; results view assumes four.*
- **Weights that don't sum to 100:** §5.1 normalizes by `Σweight`, so it's mathematically safe — but a non-100 sum is a data-quality smell. Surface a warning in the authoring flow.
- **Ties in comparison:** two employees with identical `overallPct` — the tornado chart renders both bars equal; no tiebreak needed.
- **Recommendation on `Below` + `up` trend:** falls through to `hold` (the `elif` requires Exceeds/Excellence). Confirm this is intended — a fast-improving low performer still gets "develop first."

**Open product questions (need stakeholder decision)**
1. **Merit ranges are hardcoded per band (§5.7).** Should these be configurable per org / per cycle, or is the fixed policy intentional for consistency? *(Affects whether merit tables become a config entity.)*
2. **Bonus multiplier is band-only** — trend and percentile don't affect it (unlike merit). Intended asymmetry, or should bonus also flex?
3. **"ปิด gap การทำงานร่วมกันก่อน"** hardcodes the collaboration dimension in the promo copy. Should this instead name *whichever* dimension carries the blind-spot flag?
4. **Percentile is stored, not computed.** Who owns computing it and when — is it a batch job at cycle close? Out of scope here but a dependency.
5. **Decision history:** the model keeps one decision per manager per cycle (upsert). Do we need an audit trail of edits, or is last-write-wins acceptable?
```
