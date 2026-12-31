# Teable schema

Everything is stored in **one table**. Its own name does not matter. Column names and select options must match exactly, including case. `npm run check:teable` reports anything missing or mistyped without writing data.

`record_type` says what each row is. The app fills in only the columns that apply and leaves the rest empty.

| Column | Teable type | Interviewer rows | Interview rows |
| - | - | - | - |
| `name` | Single line text (first column) | Interviewer's name | Candidate's name |
| `record_type` | Single select: `Interviewer`, `Interview` | `Interviewer` | `Interview` |
| `designation` | Single line text | Yes | |
| `interviewer_role` | Single select: `Captain`, `Assistant` | Yes | |
| `is_active` | Checkbox | Unticked people are never drawn | |
| `is_fixed` | Checkbox | Protects a permanent captain | |
| `interview_id` | Single line text | | Yes |
| `interview_mode` | Single select: `Online`, `In-person` | | Yes |
| `job_role` | Single line text | | Yes |
| `scheduled_at` | Date with time | | Yes, stored in UTC |
| `captain_name` | Single line text | | Yes |
| `captain_id` | Single line text | | The captain's Teable record ID |
| `assistant_1_name` | Single line text | | Yes |
| `assistant_1_id` | Single line text | | Yes |
| `assistant_2_name` | Single line text | | Yes |
| `assistant_2_id` | Single line text | | Yes |
| `status` | Single select: `Scheduled`, `Completed`, `Cancelled` | | Yes |
| `created_at` | Created time, or Date with time | Yes | Yes |

Miniatures are not stored in Teable. They are image files in `client/src/assets/miniatures/`.

Rows without a `record_type` are ignored. For easier reading in Teable, add two views filtered by `record_type`. Views do not affect the app.

**Optional:** turn on unique values for `interview_id`. The server already prevents duplicate saves; this also covers two copies of the server saving the same interview at the same moment.

## Finding the values for `server/.env`

| Variable | Where |
| - | - |
| `TEABLE_ACCESS_TOKEN` | Avatar > Settings > Developer tools > Personal access tokens. Choose the **Edit data** preset and limit access to this project. If `npm run check:teable` says the token was refused, use **Customize each part** and set Structure to Read |
| `TEABLE_TABLE_ID` | Open the table. The part of the address starting with `tbl` |

The token is shown once and expires on the date you pick. When it expires, create a new one, copy it and run `npm run set-token`, which saves it here without displaying it.

## Renaming columns

To rename a column safely, pin it to its field ID in `server/.env`:

```
TEABLE_FIELD_IDS={"job_role":"fldXXXXXXXX"}
```

## API used

All calls are in `server/services/teable.service.ts`, checked against the [Teable API docs](https://help.teable.ai/en/api-doc/overview) in December 2026.

| Purpose | Request |
| - | - |
| Resolve and verify columns | `GET /api/table/{tableId}/field` |
| List one kind of row, 100 at a time | `GET /api/table/{tableId}/record?take&skip&filter` |
| Create, update | `POST /api/table/{tableId}/record`, `PATCH .../record/{recordId}` |
