# FinNexus OS — Frontend API Response Assumptions

> **Share this file with Persons 2, 3, and 4 during Hours 0–3** so all backend endpoints match the frontend TypeScript types in `src/types/finnexus.ts`.
> Every monetary field is an **integer in paise** (`INR * 100`, never floats). All timestamps are **ISO-8601 UTC strings** (`YYYY-MM-DDTHH:mm:ssZ`), and calendar dates are `YYYY-MM-DD`.

---

## Global Conventions

- **Authentication**: `Authorization: Bearer <token>` header on all endpoints except `POST /auth/login`.
- **WebSocket**: `WS /ws?token=<token>&after_seq=<last_seq>` streams `FinNexusEvent` JSON objects one message per event. Server replays any events with `seq > after_seq` in ascending order before switching to live streaming.
- **Idempotency**: `POST /transactions` and `POST /goals/{id}/contribute` include an `idempotency_key` string in the JSON body (and optional `Idempotency-Key` HTTP header). Re-submitting the same `idempotency_key` returns the original response without creating duplicate events.
- **Source of Truth**: Frontend never derives account balances, spend limit checks, or approval eligibility locally. It renders values returned by these endpoints and updates live via WebSocket events.

---

## Person 2 Endpoints (`/core`)

### `POST /auth/login`
- **Request**: `{ "user_id": "user_owner" | "user_teen_01" | "user_teen_02" | "user_teen_03" }`
- **Response (`200`)**:
```json
{
  "token": "demo-jwt-user_owner",
  "user_id": "user_owner",
  "display_name": "Rohan Verma",
  "role": "owner",
  "account_ids": [
    "acc_personal_01",
    "acc_parent_01",
    "acc_business_01",
    "acc_teen_01",
    "acc_teen_02",
    "acc_teen_03"
  ]
}
```

### `GET /accounts`
- **Response (`200`)**:
```json
{
  "accounts": [
    {
      "account_id": "acc_personal_01",
      "owner_user_id": "user_owner",
      "name": "Personal Savings",
      "account_type": "personal",
      "balance_paise": 48250000,
      "currency": "INR",
      "frozen": false,
      "updated_at": "2026-12-04T09:15:00Z"
    }
  ],
  "total_balance_paise": 168920000,
  "as_of_seq": 1042
}
```

### `GET /transactions?account_id=`
- **Query**: `account_id` optional (omit for all visible accounts).
- **Response (`200`)**:
```json
{
  "transactions": [
    {
      "request_event_id": "evt_req_01",
      "event_id": "evt_txn_01",
      "seq": 1042,
      "idempotency_key": "idem_1042",
      "account_id": "acc_teen_01",
      "account_type": "family_teen",
      "counterparty_account_id": "ext_world",
      "direction": "debit",
      "amount_paise": 45000,
      "currency": "INR",
      "merchant": "Crossword Bookstores",
      "description": "Physics Olympiad prep guide",
      "category": "Education",
      "category_confidence": 0.96,
      "category_rule": "merchant_keyword:bookstore",
      "status": "posted",
      "failure_reason": null,
      "approval_id": null,
      "occurred_at": "2026-12-04T09:10:00Z",
      "source": "sandbox"
    }
  ],
  "as_of_seq": 1042
}
```

### `POST /transactions`
- **Request**:
```json
{
  "idempotency_key": "uuid-v4",
  "account_id": "acc_teen_01",
  "counterparty_account_id": "ext_world",
  "direction": "debit",
  "amount_paise": 350000,
  "merchant": "Croma Electronics",
  "description": "Wireless headphones"
}
```
- **Response (`200`)**:
```json
{
  "status": "posted | held | failed",
  "request_event_id": "evt_req_99",
  "approval_id": "apr_04",
  "reason": "Exceeds single-transaction approval threshold",
  "idempotent_replay": false
}
```

### `GET /events?after_seq=`
- **Response (`200`)**:
```json
{
  "events": [ /* FinNexusEvent[] matching shared contract */ ],
  "last_seq": 1042
}
```

### `GET /anomalies?account_id=`
- **Response (`200`)**:
```json
{
  "anomalies": [
    {
      "anomaly_id": "anom_01",
      "event_ref": "evt_txn_39",
      "matched_event_id": "evt_txn_38",
      "account_id": "acc_business_01",
      "merchant": "CloudStack Hosting",
      "amount_paise": 1850000,
      "kind": "near_duplicate",
      "score": 0.94,
      "reason": "Matching merchant and identical amount within 4 minutes",
      "detected_at": "2026-12-04T08:42:00Z",
      "seq": 1039
    }
  ],
  "as_of_seq": 1042
}
```

### `GET /forecast?account_id=&days=` and `POST /forecast/scenario`
- **POST Request**: `{ "account_id": "acc_business_01", "days": 30, "income_change_pct": -10, "expense_change_pct": 15, "invoice_delay_days": 10 }`
- **Response (`200`)**:
```json
{
  "account_id": "acc_business_01",
  "horizon_days": 30,
  "opening_balance_paise": 78400000,
  "shortage_date": "2026-12-23",
  "minimum_p10_paise": -14200000,
  "series": [
    { "date": "2026-12-05", "p10_paise": 74000000, "p50_paise": 79100000, "p90_paise": 83800000 }
  ],
  "assumptions": {
    "income_change_pct": -10,
    "expense_change_pct": 15,
    "invoice_delay_days": 10
  }
}
```

### `POST /demo/anomaly` | `POST /demo/payment-failure`
- **Response (`200`)**: `{ "ok": true, "message": "string", "event_seq": 1043, "failure_armed": true }`

### `POST /demo/replay`
- **Response (`200`)**:
```json
{
  "events_replayed": 142,
  "balances_match": true,
  "duration_ms": 38,
  "comparisons": [
    {
      "account_id": "acc_business_01",
      "name": "Verma Craft Studio (Business)",
      "stored_balance_paise": 78400000,
      "replayed_balance_paise": 78400000,
      "matches": true
    }
  ],
  "event_seq": 1044
}
```

---

## Person 3 Endpoints (`/family`)

### `GET /family/overview`
- **Response (`200`)**:
```json
{
  "parent_account": { /* AccountRecord */ },
  "teens": [
    {
      "user_id": "user_teen_01",
      "account_id": "acc_teen_01",
      "name": "Aarav Verma",
      "age": 16,
      "balance_paise": 625000,
      "allowance_paise": 250000,
      "allowance_cadence": "weekly",
      "per_txn_limit_paise": 200000,
      "daily_limit_paise": 400000,
      "approval_threshold_paise": 150000,
      "daily_spent_paise": 45000,
      "blocked_categories": ["Gaming", "Crypto"],
      "frozen": false,
      "saving_streak_days": 14,
      "badges": [
        { "id": "b1", "label": "14-Day Saver", "description": "Zero impulse overrides for 2 weeks", "earned": true, "progress_pct": 100 }
      ]
    }
  ],
  "pending_approval_count": 2,
  "total_teen_balance_paise": 1415000
}
```

### `PUT /family/teens/{account_id}/allowance`
- **Request**: `{ "allowance_paise": 300000, "cadence": "weekly" | "monthly" }`
- **Response (`200`)**: Updated `TeenProfile`

### `PUT /family/teens/{account_id}/limits`
- **Request**: `{ "per_txn_limit_paise": 250000, "daily_limit_paise": 500000, "approval_threshold_paise": 150000, "blocked_categories": ["Gaming"] }`
- **Response (`200`)**: Updated `TeenProfile`

### `PUT /family/teens/{account_id}/freeze`
- **Request**: `{ "frozen": true, "reason": "Card misplaced" }`
- **Response (`200`)**: Updated `TeenProfile`

### `GET /family/approvals?status=`
- **Response (`200`)**: `{ "approvals": [ /* ApprovalRequestRecord[] */ ] }`

### `POST /family/approvals/{id}/decision`
- **Request**: `{ "decision": "approved" | "rejected", "note": "Optional parent note" }`
- **Response (`200`)**: `{ "approval": /* ApprovalRequestRecord */, "txn_result": /* SubmitTransactionResponse */ }`

### `GET /expenses/summary?account_id=&month=`
- **Response (`200`)**:
```json
{
  "account_id": "all",
  "month": "2026-12",
  "total_debit_paise": 49200000,
  "total_credit_paise": 68100000,
  "categories": [
    { "category": "Inventory & Supplies", "total_paise": 19500000, "txn_count": 8, "share_pct": 39.6 }
  ],
  "daily_heatmap": [
    { "date": "2026-12-01", "day_of_week": 1, "week_index": 0, "amount_paise": 4200000, "txn_count": 6 }
  ]
}
```

### `GET /budgets` & `POST /budgets`
- **POST Request**: `{ "account_id": "acc_parent_01", "category": "Groceries", "limit_paise": 3500000, "month": "2026-12" }`
- **GET Response (`200`)**: `{ "budgets": [ /* BudgetRecord[] */ ] }`
- **POST Response (`201`)**: `BudgetRecord`

### `GET /goals`, `POST /goals`, `POST /goals/{id}/contribute`
- **POST /goals Request**: `{ "account_id": "acc_teen_01", "name": "Robotics Kit", "target_paise": 1200000, "target_date": "2027-02-15" }`
- **POST /goals/{id}/contribute Request**: `{ "amount_paise": 100000, "source_account_id": "acc_parent_01", "idempotency_key": "uuid" }`
- **GET Response (`200`)**: `{ "goals": [ /* GoalRecord[] */ ] }`

### `POST /demo/reset`
- **Response (`200`)**: `{ "ok": true, "message": "Sandbox database reset to seed=42", "event_seq": 1000 }`

---

## Person 4 Endpoints (`/business`)

### `GET /business/cashflow?from=&to=`
- **Response (`200`)**:
```json
{
  "account_id": "acc_business_01",
  "from": "2026-11-05",
  "to": "2026-12-04",
  "total_inflow_paise": 148500000,
  "total_outflow_paise": 104200000,
  "net_cashflow_paise": 44300000,
  "series": [
    { "date": "2026-11-28", "inflow_paise": 8200000, "outflow_paise": 4100000, "net_paise": 4100000 }
  ]
}
```

### `GET /business/sales`
- **Response (`200`)**: `{ "sales": [ /* BusinessSaleRecord[] */ ], "total_sales_paise": 148500000, "settled_paise": 112000000, "pending_paise": 36500000 }`

### `GET /business/inventory`
- **Response (`200`)**: `{ "items": [ /* InventoryItemRecord[] */ ], "total_stock_value_paise": 62800000, "total_inventory_expense_paise": 24600000, "low_stock_count": 2 }`

### `GET /business/invoices?status=`
- **Response (`200`)**: `{ "invoices": [ /* InvoiceRecord[] */ ], "pending_total_paise": 29500000, "overdue_total_paise": 18200000, "paid_total_paise": 94000000 }`

### `POST /business/invoices/{id}/pay`
- **Request**: `{ "idempotency_key": "uuid-v4" }`
- **Response (`200`)**: `{ "invoice": /* InvoiceRecord */, "txn_result": /* SubmitTransactionResponse */ }`

### `GET /insights?account_id=`
- **Response (`200`)**: `{ "insights": [ /* InsightRecord[] */ ] }`

### `POST /demo/simulator/start` | `POST /demo/simulator/stop` | `POST /demo/simulator/next`
- **Response (`200`)**: `{ "ok": true, "message": "string", "simulator_running": true, "event_seq": 1045 }`
