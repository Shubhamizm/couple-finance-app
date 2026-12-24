import { describe, expect, it } from 'vitest';
import {
  isStatementEmail,
  parseStatementWithRegex,
} from '../../../supabase/functions/_shared/statementParser';

describe('statementParser', () => {
  it('distinguishes monthly statements from single-swipe transaction alerts', () => {
    expect(
      isStatementEmail(
        'Your HSBC Credit Card statement (HSBC LIVE+ CREDIT CARD)',
        'Please find attached your monthly statement.',
        [{ filename: 'statement.pdf', contentType: 'application/pdf' }]
      )
    ).toBe(true);

    expect(
      isStatementEmail(
        'Transaction alert for your ICICI Credit Card',
        'Your ICICI Bank Credit Card XX3003 has been used for a transaction of INR 508.00 at Amazon.',
        []
      )
    ).toBe(false);
  });

  it('extracts HSBC CASHBACK CREDIT, due date, total due, min due, and credit limit', () => {
    const parsed = parseStatementWithRegex(
      'hsbc@hsbc.co.in',
      'Fwd: Your HSBC Credit Card statement (HSBC LIVE+ CREDIT CARD)',
      'ACCOUNT SUMMARY MR SHUBHAM GUPTA 28 DEC 2026 100.00 14 NOV 2026 To 13 DEC 2026 6,384.00 537,000.00 107,400.00 xx 6428 SHUBHAM GUPTA 14NOV CASHBACK CREDIT 1,263.00 CR 14NOV Zepto Marketplace',
      '2026-12-24T05:47:04Z'
    );

    expect(parsed).not.toBeNull();
    expect(parsed?.bankHint).toBe('hsbc');
    expect(parsed?.cardLast4).toBe('6428');
    expect(parsed?.statementMonth).toBe('2026-12');
    expect(parsed?.statementDate).toBe('2026-12-13');
    expect(parsed?.dueDate).toBe('2026-12-28');
    expect(parsed?.minDue).toBe(100);
    expect(parsed?.totalDue).toBe(6384);
    expect(parsed?.creditLimit).toBe(537000);
    expect(parsed?.rewardsCredited).toBe(1263);
    expect(parsed?.rewardsUnit).toBe('Cashback');
  });

  it('extracts AU Ixigo due amount, min due, due date, limit, and page-2 earned points', () => {
    const parsed = parseStatementWithRegex(
      'statements@aubank.in',
      'Your Ixigo Credit Card Statement -December 2026 is here!',
      `Total amount due ₹28,579.87
       Minimum amount due ₹1,430.00
       Total Credit Limit: ₹1,37,000.00
       Payment due date 12 Jan 2027
       Opening balance 2,125 Earned 450 Bonus Points 0`,
      '2026-12-24T13:05:03Z'
    );

    expect(parsed).not.toBeNull();
    expect(parsed?.bankHint).toBe('au');
    expect(parsed?.totalDue).toBe(28579.87);
    expect(parsed?.minDue).toBe(1430);
    expect(parsed?.creditLimit).toBe(137000);
    expect(parsed?.dueDate).toBe('2027-01-12');
    expect(parsed?.statementMonth).toBe('2026-12');
    expect(parsed?.rewardsCredited).toBe(450);
    expect(parsed?.rewardsUnit).toBe('Points');
  });

  it('extracts Swiggy HDFC cashback summary and HDFC Ultimo CashPoints', () => {
    const swiggy = parseStatementWithRegex(
      'statements@hdfcbank.net',
      'Swiggy HDFC Bank Credit Card Statement - December 2026',
      'TOTAL AMOUNT DUE C 1,904.00 MINIMUM DUE C 200.00 DUE DATE 08 Jan, 2027 20/11/2026| 00:00 10% Swiggy CashBack + C 28.30 24/11/2026| 00:00 10% Swiggy CashBack + C 112.90 03/12/2026| 00:00 5% Swiggy Cashback + C 45.60',
      '2026-12-20T08:00:00Z'
    );
    expect(swiggy?.bankHint).toBe('hdfc');
    expect(swiggy?.totalDue).toBe(1904);
    expect(swiggy?.minDue).toBe(200);
    expect(swiggy?.dueDate).toBe('2027-01-08');
    expect(swiggy?.rewardsCredited).toBe(186.8);
    expect(swiggy?.rewardsUnit).toBe('Cashback');

    const ultimo = parseStatementWithRegex(
      'statements@hdfcbank.net',
      'HDFC Ultimo Credit Card Statement - December 2026',
      'TOTAL AMOUNT DUE C 2,270.00 MINIMUM DUE C 200.00 DUE DATE 08 Jan, 2027 Cash Points 216 Opening Balance Earned Disbursed Adjusted/Lapsed 0 216 0 0',
      '2026-12-20T08:00:00Z'
    );
    expect(ultimo?.rewardsCredited).toBe(216);
    expect(ultimo?.rewardsUnit).toBe('CashPoints');

    const tataNeu = parseStatementWithRegex(
      'statements@hdfcbank.net',
      'Tata Neu Infinity HDFC Bank Credit Card Statement - December 2026',
      'TOTAL AMOUNT DUE C 43,018.00 MINIMUM DUE C 2,160.00 DUE DATE 08 Jan, 2027 NeuCoins with Bank 198 Opening NeuCoins with Bank NeuCoins Earned (Base+Bonus) NeuCoins Transferred to Tata Neu Adjusted/Lapsed 217 198 217 0',
      '2026-12-24T14:57:29Z'
    );
    expect(tataNeu?.totalDue).toBe(43018);
    expect(tataNeu?.minDue).toBe(2160);
    expect(tataNeu?.dueDate).toBe('2027-01-08');
    expect(tataNeu?.rewardsCredited).toBe(198);
    expect(tataNeu?.rewardsUnit).toBe('NeuCoins');
  });

  it('extracts BOB Eterna due, limit, and earned points', () => {
    const bob = parseStatementWithRegex(
      'statements@bobcard.co.in',
      'BOBCARD Eterna Statement - December 2026',
      '162XXXXXX4880 Sanctioned Credit Limit: ₹200,000 Payment Due Date Minimum Amount Due Total Amount Due 01/01/2027 Pay Now 200.00 ₹ 7,268.10DR Opening Balance Earned Redeemed/Expired Balance 1016 1090 0 2106',
      '2026-12-20T08:00:00Z'
    );
    expect(bob?.bankHint).toBe('bob');
    expect(bob?.cardLast4).toBe('4880');
    expect(bob?.creditLimit).toBe(200000);
    expect(bob?.dueDate).toBe('2027-01-01');
    expect(bob?.minDue).toBe(200);
    expect(bob?.totalDue).toBe(7268.1);
    expect(bob?.rewardsCredited).toBe(1090);
    expect(bob?.rewardsUnit).toBe('Points');
  });

  it('extracts Amazon Pay ICICI cashback, total due, and min due', () => {
    const icici = parseStatementWithRegex(
      'statements@icicibank.com',
      'Amazon Pay ICICI Bank Credit Card Statement for the period November 6, 2026 to December 5, 2026',
      'Total Amount due Minimum Amount due EARNINGS Earned Earnings transfered to Amazon Pay balance* 661 661 Apparel/Grocery-78% Others-22% 78% 22% ` 1,110.00 ` 22,139.81',
      '2026-12-24T15:32:51Z'
    );
    expect(icici?.bankHint).toBe('icici');
    expect(icici?.minDue).toBe(1110);
    expect(icici?.totalDue).toBe(22139.81);
    expect(icici?.rewardsCredited).toBe(661);
    expect(icici?.rewardsUnit).toBe('Cashback');
  });

  it('extracts OneCard 3-column email summary (total due, min due, due date)', () => {
    const onecard = parseStatementWithRegex(
      'statement@getonecard.app',
      'BOBCARD One Credit Card statement for December 2026',
      "Here's a quick summary of your statement for December. Total amount due Minimum amount due Payment due date ₹ 489.15 ₹ 100.00 04 Jan, 2027",
      '2026-12-23T21:16:09Z'
    );
    expect(onecard?.bankHint).toBe('onecard');
    expect(onecard?.totalDue).toBe(489.15);
    expect(onecard?.minDue).toBe(100);
    expect(onecard?.dueDate).toBe('2027-01-04');
  });

  it('extracts Axis Ace summary block, credit limit, and cashback', () => {
    const axis = parseStatementWithRegex(
      'statements@axisbank.com',
      'Your Axis Bank Ace Credit Card Statement ending XX69 - December 2026',
      'PAYMENT SUMMARY Total Payment Due Minimum Payment Due Statement Period Payment Due Date Statement Generation Date 14/11/2026 - 12/12/2026 01/01/2027 12/12/2026 7,492.67 Dr 384.00 Dr Credit Card Number Credit Limit Available Credit Limit Available Cash Limit 470011******6969 230,000.00 222,507.33 69,000.00 CASHBACK DETAILS Cashback Earned Cashback Credited 116.00 0.00',
      '2026-12-24T15:54:47Z'
    );
    expect(axis?.bankHint).toBe('axis');
    expect(axis?.cardLast4).toBe('6969');
    expect(axis?.dueDate).toBe('2027-01-01');
    expect(axis?.statementDate).toBe('2026-12-12');
    expect(axis?.totalDue).toBe(7492.67);
    expect(axis?.minDue).toBe(384);
    expect(axis?.creditLimit).toBe(230000);
    expect(axis?.rewardsCredited).toBe(116);
    expect(axis?.rewardsUnit).toBe('Cashback');
  });
});
