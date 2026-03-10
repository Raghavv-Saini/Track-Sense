/**
 * @fileoverview Basic property test to verify fast-check configuration
 */

import fc from 'fast-check';

describe('Property-Based Testing Setup', () => {
  it('should have fast-check configured correctly', () => {
    fc.assert(
      fc.property(fc.integer(), (n) => {
        return n + 0 === n;
      }),
      { numRuns: 100 }
    );
  });

  it('should support custom arbitraries', () => {
    const modifierStateArbitrary = fc.record({
      alt: fc.boolean(),
      ctrl: fc.boolean(),
      shift: fc.boolean(),
      meta: fc.boolean()
    });

    fc.assert(
      fc.property(modifierStateArbitrary, (modifiers) => {
        return typeof modifiers.alt === 'boolean' &&
               typeof modifiers.ctrl === 'boolean' &&
               typeof modifiers.shift === 'boolean' &&
               typeof modifiers.meta === 'boolean';
      }),
      { numRuns: 100 }
    );
  });
});
