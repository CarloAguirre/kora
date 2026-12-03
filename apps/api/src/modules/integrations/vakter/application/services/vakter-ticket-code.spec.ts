import { describe, expect, it } from 'vitest';
import { parseVakterTicketCode } from './vakter-ticket-code';

describe('parseVakterTicketCode', () => {
  it.each([
    ['IN0948', 'IN', 948],
    ['ME0886', 'ME', 886],
    ['OP0012', 'OP', 12],
    ['in0948', 'IN', 948],
    [' IN-0948 ', 'IN', 948],
    ['IN12345', 'IN', 12345],
  ])('reconoce el código visible %s', (raw, prefix, number) => {
    expect(parseVakterTicketCode(raw)).toEqual({ prefix, number });
  });

  it.each([
    ['TK-0948', 948],
    ['tk-948', 948],
    ['TK0948', 948],
  ])('reconoce el código interno %s sin exigir tipo de servicio', (raw, number) => {
    expect(parseVakterTicketCode(raw)).toEqual({ prefix: null, number });
  });

  it.each(['', 'IN', '0948', 'XX0948', 'IN09A8', 'IN1234567890', '11111111-1111-4111-8111-111111111111'])(
    'descarta %j',
    (raw) => {
      expect(parseVakterTicketCode(raw)).toBeNull();
    },
  );
});
