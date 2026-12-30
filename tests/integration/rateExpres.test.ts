import { expect, it } from 'vitest';

it('échoue exprès, pour vérifier que GitHub refuse la fusion (session 2)', () => {
  expect('la fusion').toBe('bloquée');
});
