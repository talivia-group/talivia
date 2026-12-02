import { beforeEach, expect, test, vi } from 'vitest';
import { Prisma } from '@/generated/prisma/client';

vi.mock('@/lib/prisma', () => ({
  default: {
    client: {
      session: { findFirst: vi.fn() },
      visitor: { findFirst: vi.fn() },
    },
    rawQuery: vi.fn(),
    getDateSQL: vi.fn(() => 'activity_date'),
    getTimestampDiffSQL: vi.fn(() => '0'),
  },
}));

vi.mock('@/lib/clickhouse', () => ({ default: {} }));

vi.mock('./sessionPayments', () => ({
  getSessionPaymentSummary: vi.fn(async () => ({})),
}));

const prisma = (await import('@/lib/prisma')).default;
const { getWebsiteSession } = await import('./getWebsiteSession');

beforeEach(() => {
  vi.clearAllMocks();
});

test('only selects visitor fields that exist on the Visitor model', async () => {
  (prisma.client.session.findFirst as any).mockResolvedValue({
    id: 'session-1',
    visitorId: 'visitor-1',
  });
  (prisma.rawQuery as any).mockResolvedValue([
    {
      id: 'session-1',
      source: 'Direct',
      firstAt: new Date('2026-12-01T10:00:00.000Z'),
      lastAt: new Date('2026-12-01T10:05:00.000Z'),
    },
  ]);
  (prisma.client.visitor.findFirst as any).mockResolvedValue({
    id: 'visitor-1',
    firstSeenAt: new Date('2026-11-01T09:00:00.000Z'),
    firstSource: 'linkedin',
    firstMedium: 'social',
    firstCampaign: 'launch',
    firstReferrerDomain: 'linkedin.com',
    firstLandingPath: '/',
  });

  const result = await getWebsiteSession('site-1', 'session-1');

  const { select } = (prisma.client.visitor.findFirst as any).mock.calls[0][0];
  const visitorFields = Object.values(Prisma.VisitorScalarFieldEnum);

  expect(Object.keys(select).filter(field => !visitorFields.includes(field as any))).toEqual([]);
  expect(result).toMatchObject({
    acquisitionSource: 'linkedin',
    firstTouchMedium: 'social',
    firstTouchCampaign: 'launch',
  });
});
