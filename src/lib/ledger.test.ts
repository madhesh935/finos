import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialEventStreamState,
  ingestEvents,
} from './eventReducer';
import { MockFinNexusBackend } from './mockBackend';
import type { FinNexusEvent } from '../types/finnexus';

function makeEvent(seq: number, eventId: string): FinNexusEvent<'txn.requested'> {
  return {
    seq,
    event_id: eventId,
    idempotency_key: `key_${eventId}`,
    type: 'txn.requested',
    account_id: 'acc_personal_01',
    account_type: 'personal',
    counterparty_account_id: 'ext_world',
    direction: 'debit',
    amount_paise: 10000,
    currency: 'INR',
    occurred_at: '2026-12-04T09:00:00Z',
    source: 'sandbox',
    payload: { merchant: 'Test Merchant', description: 'Unit test' },
  };
}

test('ingestEvents tracks lastSeq, sorts by seq, and drops duplicate event_id', () => {
  let state = createInitialEventStreamState();
  const r1 = ingestEvents(state, [makeEvent(1002, 'e2'), makeEvent(1001, 'e1')]);
  state = r1.nextState;
  assert.equal(r1.accepted.length, 2);
  assert.equal(state.lastSeq, 1002);
  assert.deepEqual(
    state.events.map((e) => e.seq),
    [1001, 1002],
  );

  const r2 = ingestEvents(state, [makeEvent(1002, 'e2'), makeEvent(1003, 'e3')]);
  state = r2.nextState;
  assert.equal(r2.accepted.length, 1);
  assert.equal(state.droppedDuplicates, 1);
  assert.equal(state.lastSeq, 1003);
});

test('MockFinNexusBackend enforces idempotency_key on POST /transactions', () => {
  const backend = new MockFinNexusBackend();
  const before = backend.getAccounts('user_owner').total_balance_paise;
  const req = {
    idempotency_key: 'idem_test_unique_1',
    account_id: 'acc_personal_01',
    direction: 'debit' as const,
    amount_paise: 50000,
    merchant: 'BigBasket Daily',
    description: 'Milk and bread',
  };

  const first = backend.submitTransaction(req);
  const afterFirst = backend.getAccounts('user_owner').total_balance_paise;
  const second = backend.submitTransaction(req);
  const afterSecond = backend.getAccounts('user_owner').total_balance_paise;

  assert.equal(first.status, 'posted');
  assert.equal(second.status, 'posted');
  assert.equal(second.idempotent_replay, true);
  assert.equal(afterFirst, before - 50000);
  assert.equal(afterSecond, afterFirst);
});

test('MockFinNexusBackend teen spend policy allows, holds, and rejects accurately', () => {
  const backend = new MockFinNexusBackend();

  // Blocked category (Gaming) -> rejected
  const blocked = backend.submitTransaction({
    idempotency_key: 'teen_block_1',
    account_id: 'acc_teen_01',
    direction: 'debit',
    amount_paise: 50000,
    merchant: 'Steam Store',
    description: 'Gaming wallet topup',
  });
  assert.equal(blocked.status, 'failed');

  // Above ₹1,500 approval threshold -> held for parent
  const held = backend.submitTransaction({
    idempotency_key: 'teen_hold_1',
    account_id: 'acc_teen_01',
    direction: 'debit',
    amount_paise: 200000,
    merchant: 'Crossword Bookstores',
    description: 'Complete encyclopedia set',
  });
  assert.equal(held.status, 'held');
  assert.ok(held.approval_id);

  // Parent approves -> resumes and posts to ledger
  const beforeApprove = backend.getAccounts('user_teen_01').accounts[0].balance_paise;
  const decision = backend.decideApproval(held.approval_id!, { decision: 'approved' });
  const afterApprove = backend.getAccounts('user_teen_01').accounts[0].balance_paise;
  assert.equal(decision.txn_result.status, 'posted');
  assert.equal(afterApprove, beforeApprove - 200000);
});

test('MockFinNexusBackend ledger replay verifies 100% balance match', () => {
  const backend = new MockFinNexusBackend();
  backend.stepSimulator();
  backend.triggerDemoAnomaly();
  backend.armPaymentFailure();
  const replay = backend.runLedgerReplay();
  assert.equal(replay.balances_match, true);
  assert.ok(replay.events_replayed > 20);
  assert.ok(replay.comparisons.every((c) => c.matches));
});
