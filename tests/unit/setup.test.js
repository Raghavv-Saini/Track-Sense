/**
 * @fileoverview Basic setup test to verify Jest configuration
 */

describe('Project Setup', () => {
  it('should have Jest configured correctly', () => {
    expect(true).toBe(true);
  });

  it('should support ES6+ features', () => {
    const arrow = () => 'arrow function';
    const { value } = { value: 'destructuring' };
    expect(arrow()).toBe('arrow function');
    expect(value).toBe('destructuring');
  });
});
